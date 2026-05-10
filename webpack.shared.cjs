function createCssRules() {
  return [
    {
      test: /\.module\.css$/,
      use: [
        "style-loader",
        {
          loader: "css-loader",
          options: {
            modules: {
              namedExport: false,
              localIdentName: "[name]__[local]__[hash:base64:5]"
            }
          }
        }
      ]
    },
    {
      test: /\.css$/,
      exclude: /\.module\.css$/,
      use: ["style-loader", "css-loader"]
    }
  ];
}

function createSharedDependencies(deps) {
  return {
    react: { singleton: true, requiredVersion: deps.react },
    "react-dom": { singleton: true, requiredVersion: deps["react-dom"] },
    "@final-mfe/contracts": { singleton: true, requiredVersion: false },
    "@final-mfe/ui": { singleton: true, requiredVersion: false }
  };
}

module.exports = {
  createCssRules,
  createSharedDependencies
};
