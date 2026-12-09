"""Idempotent restore of price_items from a preview export into the main site database.
Usage: MAIN_SUPABASE_URL=... MAIN_SUPABASE_SERVICE_ROLE_KEY=... python3 restore-to-main.py preview.json [--apply] [report.json]
Existing rows are matched by (category, name, unit) or name and keep their IDs; missing rows are inserted with the preview ID.
Never deletes; the key is read from the environment and never printed."""
import os, sys, json, re, requests
src = json.load(open(sys.argv[1])); apply = "--apply" in sys.argv
u = os.environ["MAIN_SUPABASE_URL"].rstrip("/"); k = os.environ["MAIN_SUPABASE_SERVICE_ROLE_KEY"].strip().strip("'\"")
H = {"apikey": k, "Authorization": "Bearer " + k, "Content-Type": "application/json"}
F = ["category", "public_category", "name", "unit", "price", "price_from", "description", "comment", "is_public", "in_calculator", "sort_order"]
n = lambda s: re.sub(r"\s+", " ", s.strip().lower().replace("ё", "е"))
val = lambda f, v: float(v) if f == "price" else v
dst = requests.get(u + "/rest/v1/price_items?select=*", headers=H).json()
by_id = {r["id"]: r for r in dst}
src_ids = {r["id"] for r in src}
names = {}
for r in src: names.setdefault(n(r["name"]), []).append(r)
pairs, used, extra = [], set(), []
for d in dst:
    if d["id"] in src_ids: continue  # already restored by ID
    c = names.get(n(d["name"]), [])
    exact = [r for r in c if n(r["category"]) == n(d["category"]) and n(r["unit"]) == n(d["unit"])]
    pick = exact[0] if len(exact) == 1 else (c[0] if len(c) == 1 else None)
    if pick is None or pick["id"] in used: extra.append(d); continue
    used.add(pick["id"]); pairs.append((d, pick))
if extra: sys.exit("СТОП: в основной базе есть позиции без однозначного соответствия: " + json.dumps([(e["id"], e["name"]) for e in extra], ensure_ascii=False))
updates, inserts = [], []
for d, s in pairs:
    diff = {f: {"old": d[f], "new": s[f]} for f in F if val(f, d[f]) != val(f, s[f])}
    if diff: updates.append({"id": d["id"], "preview_id": s["id"], "name": s["name"], "changes": diff})
for s in src:
    if s["id"] in used: continue
    if s["id"] in by_id:
        d = by_id[s["id"]]; diff = {f: {"old": d[f], "new": s[f]} for f in F if val(f, d[f]) != val(f, s[f])}
        if diff: updates.append({"id": s["id"], "preview_id": s["id"], "name": s["name"], "changes": diff})
    else: inserts.append(s)
print(json.dumps({"main_before": len(dst), "preview": len(src), "matched_existing": len(pairs), "to_update": len(updates), "to_insert": len(inserts), "apply": apply}, ensure_ascii=False))
if apply:
    for x in updates:
        r = requests.patch(u + "/rest/v1/price_items?id=eq." + x["id"], headers={**H, "Prefer": "return=representation"}, json={f: c["new"] for f, c in x["changes"].items()})
        if r.status_code != 200 or len(r.json()) != 1: sys.exit(f"СТОП: обновление {x['id']} не подтверждено ({r.status_code})")
    for i in range(0, len(inserts), 50):
        r = requests.post(u + "/rest/v1/price_items", headers={**H, "Prefer": "return=representation"}, json=inserts[i:i + 50])
        if r.status_code != 201 or len(r.json()) != len(inserts[i:i + 50]): sys.exit(f"СТОП: вставка не подтверждена ({r.status_code}) {r.text[:300]}")
rep = [a for a in sys.argv[2:] if a.endswith(".json") and a != sys.argv[1]]
if rep: json.dump({"updated": updates, "inserted": [{"id": s["id"], "category": s["category"], "name": s["name"], "unit": s["unit"], "price": s["price"], "is_public": s["is_public"]} for s in inserts]}, open(rep[0], "w"), ensure_ascii=False, indent=1)
