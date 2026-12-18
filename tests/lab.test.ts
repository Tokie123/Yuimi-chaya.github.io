import { test } from "node:test";
import assert from "node:assert/strict";
import { phase, record, readList, visitDay } from "../src/themes/fuyukawa-kagari/elysia/journal.js";
import { projectEntries } from "../src/core/data/projects.ts";
import { readFileSync } from "node:fs";

test("sky phases follow local time including midnight", () => {
  assert.deepEqual([0,5,6,10,11,16,17,18,19,23].map(h=>phase(h).index),[1,1,0,0,3,3,4,4,1,1]);
});

test("the reading journal keeps a bounded, deduplicated progress history", () => {
  let rows = [];
  for (let i=0;i<40;i++) rows = record(rows, "/blog/" + i, i, i);
  rows = record(rows, "/blog/25", 73, 100);
  assert.equal(rows.length, 30);
  assert.deepEqual(rows[0], { id:"/blog/25", progress:73, at:100 });
  assert.equal(new Set(rows.map(r=>r.id)).size,30);
});

test("day records survive denied storage and count calendar days once", () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const memory = new Map();
  try {
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
      getItem:(key:string)=>memory.get(key),setItem:(key:string,value:string)=>memory.set(key,value)
    }});
    visitDay(new Date(2026,11,31,10));
    visitDay(new Date(2026,11,31,21));
    visitDay(new Date(2027,0,1));
    assert.deepEqual(readList("days"),["2026-12-31","2027-1-1"]);
    Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("blocked")}});
    assert.doesNotThrow(()=>visitDay());
  } finally {
    if(saved) Object.defineProperty(globalThis,"localStorage",saved);
    else Reflect.deleteProperty(globalThis,"localStorage");
  }
});

test("the live Elysia works page exposes every project category", () => {
  const template = readFileSync(new URL("../src/themes/fuyukawa-kagari/elysia/ProjectsPage.astro",import.meta.url),"utf8");
  for (const p of projectEntries) assert.match(template,new RegExp("\\b"+p.line+":"));
  assert.match(template,/item\.dataset\.kind/);
});
