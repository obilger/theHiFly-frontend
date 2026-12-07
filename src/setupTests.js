import { TextDecoder, TextEncoder } from "util";

// React Router uses these Web APIs, which Jest 27's jsdom does not expose.
global.TextEncoder ??= TextEncoder;
global.TextDecoder ??= TextDecoder;
