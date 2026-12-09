import assert from "node:assert/strict";
import { test } from "node:test";

import { fmtDate, fmtMoney, fmtPct } from "../src/lib/format.ts";
import { ACADEMIC_VIEWERS, FEE_MANAGERS, MANAGERS, can } from "../src/lib/roles.ts";

test("can() checks a role against an allow-list", () => {
  assert.equal(can("ADMIN", MANAGERS), true);
  assert.equal(can("STUDENT", MANAGERS), false);
  assert.equal(can("TUTOR", ACADEMIC_VIEWERS), true);
});

test("only admins and coordinators manage fees", () => {
  assert.deepEqual(FEE_MANAGERS, ["ADMIN", "COORDINATOR"]);
  assert.equal(can("SALES", FEE_MANAGERS), false);
});

test("formatters show a dash for missing values", () => {
  assert.equal(fmtDate(null), "—");
  assert.equal(fmtDate(undefined), "—");
  assert.equal(fmtMoney(null), "—");
  assert.equal(fmtMoney(""), "—");
  assert.equal(fmtPct(null), "—");
});

test("formatters format real values", () => {
  assert.equal(fmtDate("2026-03-05T10:00:00"), "5 Mar 2026");
  assert.match(fmtMoney(1500), /1,500/);
  assert.equal(fmtPct(72.46), "72.5%");
});
