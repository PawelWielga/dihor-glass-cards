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
  return {
    name: "runtime-license-notices",
    generateBundle(_options, bundle) {
      const notices = new Map();
      const packageDirs = new Set();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const [id, info] of Object.entries(chunk.modules)) {
          if (!info.renderedLength) continue;
          const normalized = id.replace(/\\/g, "/");
          const marker = "/node_modules/";
          const offset = normalized.lastIndexOf(marker);
          if (offset === -1) continue;
          const parts = normalized.slice(offset + marker.length).split("/");
          const count = parts[0].startsWith("@") ? 2 : 1;
          packageDirs.add(normalized.slice(0, offset + marker.length) + parts.slice(0, count).join("/"));
        }
      }
      for (const dir of [...packageDirs].sort()) {
        const name = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).name;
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
