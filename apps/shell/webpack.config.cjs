const path = require("path");
const webpack = require("webpack");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const HtmlWebpackPlugin = require("html-webpack-plugin");
const { ModuleFederationPlugin } = webpack.container;
const deps = require("./package.json").dependencies;
const { createCssRules, createSharedDependencies } = require("../../webpack.shared.cjs");
const { getRemoteDefinition } = require("@final-mfe/contracts/remote-config-cjs");

module.exports = {
  entry: "./src/index.jsx",
  devtool: "source-map",
  output: {
    path: path.resolve(__dirname, "dist"),
    publicPath: "auto",
    clean: true,
    uniqueName: "shell"
  },
  resolve: {
    extensions: [".js", ".jsx"]
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: {
            presets: ["@babel/preset-env", ["@babel/preset-react", { runtime: "automatic" }]]
          }
        }
      },
      ...createCssRules()
    ]
  },
  plugins: [
    new ModuleFederationPlugin({
      name: "shell",
      remotes: {
        dashboard: getRemoteDefinition("dashboard", process.env),
        profile: getRemoteDefinition("profile", process.env),
        cart: getRemoteDefinition("cart", process.env)
      },
      shared: createSharedDependencies(deps)
    }),
    new webpack.DefinePlugin({
      "process.env.CART_REMOTE_URL": JSON.stringify(process.env.CART_REMOTE_URL || ""),
      "process.env.DASHBOARD_REMOTE_URL": JSON.stringify(process.env.DASHBOARD_REMOTE_URL || ""),
      "process.env.PROFILE_REMOTE_URL": JSON.stringify(process.env.PROFILE_REMOTE_URL || ""),
      "process.env.SHELL_PUBLIC_APP_ENV": JSON.stringify(process.env.SHELL_PUBLIC_APP_ENV || "local")
    }),
    new HtmlWebpackPlugin({
      template: "./public/index.html"
    })
  ],
  devServer: {
    port: Number(process.env.PORT || 3000),
    historyApiFallback: true,
    hot: true,
    headers: {
      "Access-Control-Allow-Origin": "*"
    }
  }
};
