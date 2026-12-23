const fs=require('node:fs');
const path=require('node:path');
// Babel is already installed with the frontend toolchain; this is a read-only audit, not a gate.
const {parse}=require('@babel/parser');
const place=new Set(['title','alt','placeholder','aria-label','aria-description','aria-valuetext','accessibilityLabel','accessibilityHint','label','description','tooltip','confirmLabel','cancelLabel','emptyMessage','message','loadingText','helperText']);
const calls=new Set(['alert','confirm','prompt','toast','setError','setFormError','setStatusMessage','setSuccessMessage','setAuthError','setLoginError','setPaymentError','setMessage','setFloatingToast','requireAuth','onRequireAuth','showToast']);
const ignore=new Set(['warn','log','debug']);
function collect(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(f=>{
   const full=path.join(dir,f.name);
   if(f.isDirectory())return ['i18n','scripts','node_modules'].includes(f.name)?[]:collect(full);
   if(/\.(jsx?|cjs|tsx?)$/.test(full)&&!/(?:test|spec)\.[jt]sx?$|\.config\.js$/.test(full))return [full];
   return [];
 });
}
function inspect(file,src){
 const ast=parse(src,{sourceType:'unambiguous',plugins:['jsx']});
 const entries=[];
 const visible=(n,kind)=>{
   if(!n)return;
   let t;
   if(n.type==='StringLiteral'||n.type==='JSXText')t=n.value;
   else if(n.type==='TemplateLiteral')t=n.quasis.map((p,i)=>p.value.raw+(i<n.expressions.length?'{…}':'')).join('');
   else if(n.type==='JSXExpressionContainer')visible(n.expression,kind);
   else if(n.type==='ConditionalExpression'){visible(n.consequent,kind);visible(n.alternate,kind);}
   else if(n.type==='LogicalExpression'){if(n.operator!=='&&')visible(n.left,kind);visible(n.right,kind);}
   else if(n.type==='ArrayExpression')n.elements.forEach(e=>visible(e,kind));
   else if(n.type==='BinaryExpression'&&n.operator==='+'){visible(n.left,kind);visible(n.right,kind);}
   if(t){const text=t.replace(/\s+/g,' ').trim();if(/[\p{L}]{2}/u.test(text))entries.push({file,line:n.loc.start.line,kind,text});}
 };
 const walk=(n,parent)=>{
  if(!n?.type)return;
  if(n.type==='JSXText')visible(n,'text');
  if(n.type==='JSXExpressionContainer'&&['JSXElement','JSXFragment'].includes(parent?.type))visible(n,'conditional');
  if(n.type==='JSXAttribute'&&place.has(n.name.name))visible(n.value,'attr:'+n.name.name);
  if(n.type==='CallExpression'||n.type==='OptionalCallExpression'){
    const c=n.callee;
    const k=c.name??(c.object?.name==='toast'||c.property?.name==='alert'?c.object.name+'.'+c.property.name:null);
    if(k&&(calls.has(k)||k.startsWith('toast.')&&!ignore.has(k.slice(6))))visible(n.arguments[0],k);
  }
  for(const [k,v] of Object.entries(n)){
    if(k==='loc'||k.endsWith('Comments'))continue;
    if(Array.isArray(v))v.forEach(x=>walk(x,n)); else if(v&&typeof v==='object')walk(v,n);
  }
 };
 walk(ast);
 return entries.filter((v,i,a)=>a.findIndex(z=>z.line===v.line&&z.text===v.text)===i);
}
function catalogDuplicateKeys(source) {
  const declaration = parse(source, { sourceType: "module" }).program.body
    .flatMap(statement => statement.declaration?.declarations || [])
    .find(item => item.id?.name === "translations");
  if (declaration?.init?.type !== "ObjectExpression") throw new Error("Missing translations catalog");
  const duplicates = [];
  function visit(node, prefix) {
    if (node?.type !== "ObjectExpression") return;
    const seen = new Set();
    for (const prop of node.properties) {
      const key = prop.key?.value ?? prop.key?.name;
      if (key === undefined) continue;
      const at = prefix ? prefix + "." + key : key;
      if (seen.has(key)) duplicates.push({ key: at, line: prop.loc.start.line });
      seen.add(key);
      visit(prop.value, at);
    }
  }
  visit(declaration.init, "");
  return duplicates;
}

module.exports = { collect, inspect, catalogDuplicateKeys };

if (require.main === module) {
  // Paths in the report are always relative to the repository.
  process.chdir(path.resolve(__dirname, "../.."));
  const files = [...collect("frontend/src"), ...collect("mobile")].sort();
  const candidates = [];
  const failures = [];
  for (const file of files) {
    try {
      candidates.push(...inspect(file, fs.readFileSync(file, "utf8")));
    } catch (error) {
      failures.push({ file, error: error.message });
    }
  }
  const duplicateKeys = catalogDuplicateKeys(fs.readFileSync('frontend/src/i18n/translations.js', 'utf8'));
  console.log(JSON.stringify({
    files: files.length,
    candidateCount: candidates.length,
    candidateFiles: new Set(candidates.map(entry => entry.file)).size,
    failures,
    duplicateKeys,
    candidates,
  }, null, 2));
  if (failures.length || duplicateKeys.length) process.exitCode = 1;
}
