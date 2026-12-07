import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { berechneImportMap, liesImportMap } from "../scripts/importmap.mjs";

const lies = (pfad) => readFile(new URL(pfad, import.meta.url), "utf8");

test("Import-Map in app/index.html passt zu node_modules/three", async () => {
  assert.deepEqual(liesImportMap(await lies("../app/index.html")), await berechneImportMap());
});

test("three kommt in der Version aus package.json von jsDelivr, jede Datei mit Prüfsumme", async () => {
  const version = JSON.parse(await lies("../package.json")).devDependencies.three;
  const basis = `https://cdn.jsdelivr.net/npm/three@${version}/`;
  const karte = await berechneImportMap();
  assert.equal(karte.imports.three, basis + "build/three.module.js");
  assert.equal(karte.imports["three/addons/"], basis + "examples/jsm/");
  for (const datei of [
    "build/three.module.js",
    "build/three.core.js",
    "examples/jsm/loaders/GLTFLoader.js",
    "examples/jsm/controls/OrbitControls.js",
    "examples/jsm/utils/BufferGeometryUtils.js",
    "examples/jsm/utils/SkeletonUtils.js",
  ]) {
    assert.match(karte.integrity[basis + datei] ?? "", /^sha384-[A-Za-z0-9+/]{64}$/, datei);
  }
});
