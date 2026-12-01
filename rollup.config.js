import typescript from "@rollup/plugin-typescript";
import resolve from "@rollup/plugin-node-resolve";
import * as pluginTerser from "@rollup/plugin-terser";
import { string } from "rollup-plugin-string";
import path from "path";
import fs from "node:fs";

const terserPlugin =
  pluginTerser.terser || pluginTerser.default || pluginTerser;

// The single HACS JavaScript asset must retain license notices even when minified.
function runtimeLicenseNotices() {
  const packages = [
    "lit", "lit-html", "lit-element", "@lit/reactive-element",
    "@lit-labs/ssr-dom-shim", "tslib",
  ];
  return {
    name: "runtime-license-notices",
    generateBundle(_options, bundle) {
      const notices = new Map();
      for (const name of packages) {
        const dir = path.join(process.cwd(), "node_modules", name);
        const metadata = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
        const files = fs.readdirSync(dir).filter(file => /^(license|licence|notice|copyrightnotice)([._-].*)?$/i.test(file) && fs.statSync(path.join(dir, file)).isFile()).sort();
        if (!files.length) throw new Error("Missing runtime license for " + name);
        const content = files.map(file => fs.readFileSync(path.join(dir, file), "utf8").trim()).join("\n\n");
        const labels = notices.get(content) || [];
        labels.push(name + "@" + metadata.version);
        notices.set(content, labels);
      }
      const blocks = ["Dihor Glass Cards - MIT", fs.readFileSync("LICENSE", "utf8").trim(), "Third-party runtime notices"];
      for (const [notice, labels] of notices) blocks.push(labels.join(", ") + "\n" + notice);
      const banner = "/*! @license\n" + blocks.join("\n\n").replace(/\*\//g, "* /") + "\n*/\n";
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === "chunk") chunk.code = banner + chunk.code;
      }
    },
  };
}

export default {
  input: "src/index.ts",
  output: {
    file: "dist/dihor-glass-cards.js",
    format: "es",
    sourcemap: false,
  },
  plugins: [
    resolve(),
    string({
      include: ["**/*.html", "**/*.css"].map((p) => path.posix.normalize(p)),
    }),
    typescript({
      tsconfig: "./tsconfig.json",
    }),
    terserPlugin(),
    runtimeLicenseNotices(),
  ],
};
