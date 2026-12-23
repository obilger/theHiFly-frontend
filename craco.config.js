// craco.config.js
const fs = require("fs");
const path = require("path");

const nodeEnv = process.env.NODE_ENV;
if (nodeEnv === "development" || nodeEnv === "production") {
  const selectedFile = path.resolve(__dirname, ".env." + nodeEnv);
  const legacyOverrides = [
    path.resolve(__dirname, ".env"),
    path.resolve(__dirname, ".env.local"),
    path.resolve(__dirname, ".env." + nodeEnv + ".local"),
  ];
  const cloudflareBuild = nodeEnv === "production" && process.env.CF_PAGES === "1";
  if (!cloudflareBuild && !fs.existsSync(selectedFile)) {
    throw new Error("Missing frontend/" + path.basename(selectedFile) + "; create the selected local environment file. See frontend/README.md.");
  }
  const activeLegacyOverride = legacyOverrides.find((file) => fs.existsSync(file));
  if (activeLegacyOverride) {
    throw new Error(
      "Unsupported dotenv override " +
        path.relative(__dirname, activeLegacyOverride) +
        "; merge it with " +
        path.basename(selectedFile) +
        " and remove it only after explicit validation.",
    );
  }
  if (cloudflareBuild) {
    // Pages provides the public build-time environment; never copy local dotenv files.
    if (fs.existsSync(selectedFile)) {
      throw new Error("Cloudflare Pages must use injected variables, not a local dotenv file.");
    }
    const value = process.env.REACT_APP_BACKEND_URL;
    let validOrigin = false;
    try {
      const url = new URL(value);
      validOrigin = url.protocol === "https:" && value === url.origin;
    } catch {
      // Do not display configuration values in the build log.
    }
    if (!validOrigin) {
      throw new Error("Cloudflare Pages requires REACT_APP_BACKEND_URL to be an explicit HTTPS origin (without a path or trailing slash).");
    }
  }
  // Delegate loading and precedence to React Scripts' native dotenv loader.
  // It loads the selected file without allowing inherited process variables
  // to be overwritten.
  require("react-scripts/config/env");
}

const config = {
  enableHealthCheck: process.env.NODE_ENV === "development" && process.env.ENABLE_HEALTH_CHECK === "true",
};

function makeDevServerV5Compatible(devServerConfig) {
  const {
    https,
    onAfterSetupMiddleware,
    onBeforeSetupMiddleware,
    onListening,
    setupMiddlewares,
    ...compatibleConfig
  } = devServerConfig;

  compatibleConfig.server =
    typeof https === "object"
      ? { type: "https", options: https }
      : https
        ? "https"
        : "http";
  // Keep browser API requests on the frontend origin. This prevents mixed-content
  // failures when the dev server runs with the local mkcert HTTPS certificate.
  compatibleConfig.proxy = [
    {
      context: ["/api"],
      target: process.env.REACT_APP_BACKEND_URL || "http://localhost:8000",
      changeOrigin: true,
      ws: true,
    },
  ];

  compatibleConfig.headers = {
    ...compatibleConfig.headers,
    "Cross-Origin-Resource-Policy": "same-origin",
  };

  if (onBeforeSetupMiddleware || setupMiddlewares) {
    compatibleConfig.setupMiddlewares = (middlewares, devServer) => {
      if (onBeforeSetupMiddleware) {
        onBeforeSetupMiddleware(devServer);
      }

      return setupMiddlewares
        ? setupMiddlewares(middlewares, devServer)
        : middlewares;
    };
  }

  compatibleConfig.onListening = (devServer) => {
    devServer.close ??= (callback) => devServer.stopCallback(callback);

    if (onListening) {
      onListening(devServer);
    }
    if (onAfterSetupMiddleware) {
      onAfterSetupMiddleware(devServer);
    }
  };

  return compatibleConfig;
}

let WebpackHealthPlugin;
let setupHealthEndpoints;
let healthPluginInstance;

if (config.enableHealthCheck) {
  WebpackHealthPlugin = require("./plugins/health-check/webpack-health-plugin");
  setupHealthEndpoints = require("./plugins/health-check/health-endpoints");
  healthPluginInstance = new WebpackHealthPlugin();
}

let webpackConfig = {
  webpack: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
    configure: (webpackConfig) => {
      webpackConfig.watchOptions = {
        ...webpackConfig.watchOptions,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/build/**',
          '**/dist/**',
          '**/coverage/**',
          '**/public/**',
        ],
      };

      if (config.enableHealthCheck && healthPluginInstance) {
        webpackConfig.plugins.push(healthPluginInstance);
      }

      return webpackConfig;
    },
  },
};

webpackConfig.devServer = (devServerConfig) => {
  if (config.enableHealthCheck && setupHealthEndpoints && healthPluginInstance) {
    const originalSetupMiddlewares = devServerConfig.setupMiddlewares;

    devServerConfig.setupMiddlewares = (middlewares, devServer) => {
      if (originalSetupMiddlewares) {
        middlewares = originalSetupMiddlewares(middlewares, devServer);
      }

      setupHealthEndpoints(devServer, healthPluginInstance);

      return middlewares;
    };
  }

  return devServerConfig;
};

const configureDevServer = webpackConfig.devServer;
webpackConfig.devServer = (devServerConfig) =>
  makeDevServerV5Compatible(configureDevServer(devServerConfig));

webpackConfig.jest = {
  configure: (jestConfig) => {
    // Jest 27 cannot resolve this package export. Use its CommonJS target.
    const routerManifest = require.resolve("react-router/package.json");
    const routerDom = require(routerManifest).exports["./dom"].default.default;
    jestConfig.moduleNameMapper = {
      ...jestConfig.moduleNameMapper,
      "^@/(.*)$": "<rootDir>/src/$1",
      "^react-router/dom$": path.resolve(path.dirname(routerManifest), routerDom),
    };
    return jestConfig;
  },
};

module.exports = webpackConfig;
