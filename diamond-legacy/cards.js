/* THE LEGACY • First Edition. Immutable season sheets, independent album and ledger. */
const Editions = (() => {
  "use strict";
  const META = "editions-1",
    OWN = "editions-owned",
    REV = "editions-revision",
    grades = ["N", "R", "SR", "UR", "LR"],
    rates = [65, 25, 8, 1.9, 0.1],
    prices = [100, 150, 200, 300, 500],
    pick = ["全世界", "国", "リーグ", "地区", "球団"],
    fields = ["", "country", "league", "district", "team"],
    rank = (v) => (v >= 85 ? 3 : v >= 75 ? 2 : v >= 60 ? 1 : 0),
    uuid = () => crypto.randomUUID(),
    encode = (x) => JSON.stringify(x),
    parse = (x) => JSON.parse(x),
    empty = () => ({
      series: {},
      ledger: [],
      balance: 0,
      paid: {},
      albums: [],
      seq: 0,
    }),
    read = async (d) => parse((await dbRead(d, META)) || "null") || empty(),
    holdings = async (d) => parse((await dbRead(d, OWN)) || "{}");
  // A small projection of the active roster avoids decoding every box score at the title.
  function catalogState(w) {
    return {
      live: w.careerEnded ? "" : "c" + legacyId(w),
      year: w.year,
      name: displayName(w.players[w.user].name),
      seasonClosed: !!w.seasonClosed,
      winterClosed: !!w.winter?.history?.some((h) => h.year === w.year),
      alive: w.careerEnded
        ? []
        : w.players
            .filter((p) => !p.retired)
            .map((p) => p.id)
            .concat(
              (w.winter?.clubs || []).flatMap((t) =>
                t.roster.map((p) => "W" + p.winterId),
              ),
            ),
    };
  }
  function guard(st, rev) {
    let check = st.get(REV);
    check.onsuccess = () => {
      if (check.result !== rev) st.transaction.abort();
    };
  }
  function commit(d, m, owned, extra = []) {
    return new Promise((resolve, reject) => {
      let tx = d.transaction("save", "readwrite"),
        st = tx.objectStore("save");
      tx.oncomplete = resolve;
      tx.onabort = () =>
        reject(
          tx.error || Error("他の画面で更新されました。開き直してください"),
        );
      try {
        guard(st, m.rev);
        m.rev = uuid();
        st.put(m.rev, REV);
        st.put(encode(m), META);
        if (owned) st.put(encode(owned), OWN);
        for (let [k, v] of extra) st.put(v, k);
      } catch (err) {
        tx.abort();
        reject(err);
      }
    });
  }
  function credit(m, id, y, pay, name) {
    let key = encode([id, y]);
    if (
      !Number.isSafeInteger(y) ||
      !Number.isFinite(pay) ||
      pay <= 0 ||
      m.paid[key]
    )
      return false;
    m.paid[key] = true;
    m.balance = Math.round((m.balance + pay) * 1e6) / 1e6;
    m.ledger.push({
      id: uuid(),
      label: name + " " + y + "年 年俸",
      amount: pay,
      date: Date.now(),
    });
    return true;
  }
  function club(t, winter) {
    let id = t.id,
      div = t.div,
      d = DLW_DEFS[div],
      l = t.league;
    if (winter)
      return {
        id,
        div,
        winter: true,
        team: t.name,
        country: nationName(d.nat),
        league: d.id + " · " + d.country,
        district: "",
        colors: dlwColors[id].split(" ").map((x) => "#" + x),
        logo: dlwAsset(t),
      };
    let brand =
        dlClubPalette(
          franchiseIdentity({ ...t, short: t.short || t.name.split(" ")[0] }),
        ) || brandForId(id),
      file = DL_BRAND_FILES.get(brand.city + "|" + brand.english);
    return {
      id,
      l,
      team: t.name,
      country: nationName(leagueInfo(l).code),
      league: dlCompLabel(dlCompKey(l, t, t.division)),
      district:
        l === 2
          ? t.division.replace(/^AL /, "PL ").replace(/^NL /, "GL ") + "地区"
          : "",
      colors: [brand.c, brand.a],
      logo: file ? "./art-v2/brands/" + file + ".webp" : "",
    };
  }
  function sheet(w, h, winter) {
    let y = h.year,
      clubs = {},
      details = [],
      index = [],
      aw = new Map();
    if (!winter)
      for (let a of w.awards || [])
        if (a.year === y) {
          if (!aw.has(a.id)) aw.set(a.id, []);
          aw.get(a.id).push(
            [a.label, a.name, a.lv === 1 ? "二軍" : ""]
              .filter(Boolean)
              .join(" "),
          );
        }
    let teams = winter ? w.winter.clubs : h.teams;
    for (let t of teams) if (!t.archived) clubs[t.id] = club(t, winter);
    let add = (q, titles) => {
      let id = q.id,
        base = w.players[id],
        tid = winter ? q.club : q.team,
        side = clubs[tid];
      if (!side || !q.bat || !q.pit) return;
      let snap = q.edition,
        ova = snap?.ova;
      // Older history did not store pitch repertoires. Never borrow a present-day rating.
      if (ova == null && winter && q.repertoire && q.stability != null)
        ova = ovr({ ...q });
      if (ova == null && q.role === "B" && !q.dual) ova = overall(q, "B");
      if (!Number.isFinite(ova)) return;
      let route = winter ? [] : (q.segments || []).filter((s) => clubs[s.team]),
        ids = [...route.map((s) => s.team), tid],
        entry = snap?.entry ?? base?.entry?.year ?? q.winterEntry,
        stats = winter ? [q.stats] : q.stats,
        face =
          snap?.face ??
          (winter
            ? photoIndexForWorld(
                w,
                dlwPortraitIdentity(w, q, w.winter.clubs[tid]),
              )
            : base
              ? photoIndexForWorld(w, base)
              : null),
        honors = winter
          ? Object.entries(titles)
              .filter(([, v]) => v === q.name)
              .map(
                ([k]) =>
                  ({
                    hr: "本塁打王",
                    avg: "首位打者",
                    w: "最多勝",
                    era: "最優秀防御率",
                    pk: "最多奪三振",
                  })[k],
              )
              .filter(Boolean)
          : aw.get(id) || [];
      let lines = route.length
        ? [...route.map((x) => x.stats), stats].map((a, i) =>
            a.map((s, j) => (i ? deltaStats(s, route[i - 1].stats[j]) : s)),
          )
        : null;
      index.push([id, ova, ids, displayName(q.name)]);
      details.push({
        age: q.age,
        pos: posName(q),
        role: q.role,
        dual: q.dual,
        face,
        years: entry && entry <= y ? y - entry + 1 : null,
        nat: snap?.nat || q.nationality || base?.nationality,
        hand: snap?.hand || q.hand,
        level: snap?.level,
        bat: q.bat,
        pit: q.pit,
        breaking: snap?.breaking,
        stability: q.stability,
        recovery: q.recovery,
        pitches: snap?.pitches ?? q.repertoire?.map((x) => x.name),
        honors,
        stats,
        lines,
        post: q.post,
        old: !snap,
      });
    };
    if (winter) {
      for (let l of h.leagues) {
        let counts = new Map();
        for (let q of l.players)
          counts.set(q.name, (counts.get(q.name) || 0) + 1);
        for (let q of l.players)
          add(q, counts.get(q.name) === 1 ? l.titles || {} : {});
      }
    } else for (let q of h.players) add(q);
    return { index, clubs, details };
  }
  async function zip(x) {
    return backupCompress(new Blob([encode(x)]));
  }
  async function unpack(pack) {
    let b = pack.blob;
    return parse(
      await (
        pack.codec === "gzip"
          ? new Response(
              b.stream().pipeThrough(new DecompressionStream("gzip")),
            )
          : b
      ).text(),
    );
  }
  // Read only historical payroll when an old active save is about to be displaced.
  async function preserveSalary(d, manifest) {
    let m = await read(d),
      changed = false;
    if (manifest?.format === 3) {
      let w = parse(await dbRead(d, manifest.live.base[0]));
      let player = null;
      for (let k of manifest.live.players) {
        player = parse(await dbRead(d, k)).find((p) => p.id === w.user);
        if (player) break;
      }
      if (!player) return;
      w.players = [];
      w.players[w.user] = player;
      let id = legacyId(w);
      for (let key of manifest.fixed.history || []) {
        let h = parse(await dbRead(d, key));
        if (
          h.generated ||
          h.year < careerStart(w) ||
          m.paid[encode([id, h.year])]
        )
          continue;
        sealArchive(h);
        changed =
          credit(
            m,
            id,
            h.year,
            historyPlayer(h, w.user)?.salary,
            displayName(player.name),
          ) || changed;
      }
    } else {
      let w = await dbRead(d, "active");
      if (w?.history) {
        initArchive(w);
        for (let h of w.history)
          if (!h.generated && h.year >= careerStart(w))
            changed =
              credit(
                m,
                legacyId(w),
                h.year,
                historyPlayer(h, w.user)?.salary,
                displayName(w.players[w.user].name),
              ) || changed;
      }
    }
    if (changed) await commit(d, m);
  }
  // Standalone v1 books contain only the protagonist. Resolve unambiguous historical clubs.
  function knownClubs() {
    let byName = new Map(),
      id = 0;
    function add(short, league) {
      let t = { id: id++, short, league },
        q = franchiseIdentity(t);
      if (!q) return;
      t.name = q.city + " " + q.nick;
      t.division = division(t);
      byName.set(t.name, byName.has(t.name) ? null : club(t, false));
    }
    CITIES.slice(0, 12).forEach((city, i) =>
      add(city, i === 5 ? 1 : i === 11 ? 0 : i < 6 ? 0 : 1),
    );
    WORLD_LEAGUES.forEach((l, i) => {
      if (i >= 2 && i !== 14) for (let city of l.cities) add(city, i);
    });
    return byName;
  }
  async function recoverBook(b, clubs, extra) {
    let [world, id] = b.id.split(":"),
      user = Number(id),
      key = "c" + b.id;
    if (!Number.isInteger(user) || !world) return null;
    let c = {
      world,
      user,
      id: b.id,
      key,
      name: b.name,
      book: b.title,
      start: b.start,
      end: b.end,
      sheets: [],
      partial: true,
    };
    for (let q of b.seasons) {
      if (
        q.year < b.start ||
        q.year > b.end ||
        q.role !== "B" ||
        q.dual ||
        !q.ability?.bat?.every(Number.isFinite) ||
        q.ability.bat.length < 6 ||
        !q.teams.length
      )
        continue;
      let teams = q.teams.map((n) => clubs.get(n));
      if (teams.some((t) => !t)) continue;
      let ref = "edition-" + uuid(),
        index = [
          [user, overall(q.ability, "B"), teams.map((t) => t.id), b.name],
        ],
        data = {
          age: q.age,
          pos: "野手",
          role: "B",
          face: b.artIndex,
          years: q.year - b.start + 1,
          nat: b.nationality,
          bat: q.ability.bat,
          stats: q.stats,
          old: true,
          honors: b.honors.filter((a) => a.year === q.year).map((a) => a.name),
        };
      extra.push(
        [
          ref,
          await zip({
            index,
            clubs: Object.fromEntries(teams.map((t) => [t.id, t])),
          }),
        ],
        [ref + "-data", await zip([data])],
      );
      c.sheets.push({ ref, year: q.year, winter: false });
    }
    return c.sheets.length ? c : null;
  }
  async function sync(d, w, book = null, books = [], manifest = null) {
    let m = await read(d),
      extra = [],
      changed = false;
    for (let b of books)
      for (let q of b.seasons || [])
        if (q.year >= b.start && q.year <= b.end)
          changed = credit(m, b.id, q.year, q.salary, b.name) || changed;
    if (w) {
      let start = careerStart(w),
        id = legacyId(w),
        key = "c" + id,
        p = w.players[w.user],
        name = displayName(p.name);
      if (
        m.series[key]?.partial &&
        book &&
        w.history.some((h) => !h.generated && h.year >= start)
      )
        delete m.series[key];
      let c = (m.series[key] ??= {
        key,
        id,
        world: String(w.legacyWorldId || w.seed),
        name,
        user: p.id,
        start,
        sheets: [],
      });
      for (let [winter, list] of [
        [false, w.history],
        [true, w.winter?.history],
      ])
        for (let h of list || []) {
          if (
            h.generated ||
            h.year < start ||
            h.year > w.year ||
            c.book ||
            c.sheets.some((x) => x.year === h.year && x.winter === winter)
          )
            continue;
          if (!winter)
            changed =
              credit(m, id, h.year, historyPlayer(h, p.id)?.salary, name) ||
              changed;
          let { index, clubs, details } = sheet(w, h, winter),
            ref = "edition-" + uuid();
          extra.push(
            [ref, await zip({ index, clubs })],
            [ref + "-data", await zip(details)],
          );
          c.sheets.push({ ref, year: h.year, winter });
          changed = true;
        }
      if (book && !c.book) {
        c.book = book.title;
        c.end = book.end;
        changed = true;
      }
    }
    let known;
    for (let b of books)
      if (!m.series["c" + b.id]) {
        let c = await recoverBook(b, (known ??= knownClubs()), extra);
        if (c) {
          m.series[c.key] = c;
          changed = true;
        }
      }
    if (manifest) {
      manifest.catalog = catalogState(w);
      extra.push([SAVE_MANIFEST, manifest]);
    }
    if (changed) await commit(d, m, null, extra);
    else if (manifest) await dbWrite(d, SAVE_MANIFEST, manifest);
    return m;
  }
  // Backups carry the wallet, album links and each immutable sheet exactly once.
  async function backup(d, append) {
    let m = await read(d);
    if (!m.rev) return;
    await append("editions", new Blob([encode(m)]));
    await append("owned", new Blob([(await dbRead(d, OWN)) || "{}"]));
    let refs = new Set(
      Object.values(m.series).flatMap((c) => c.sheets.map((h) => h.ref)),
    );
    for (let o of Object.values(await holdings(d))) refs.add(o.h.ref);
    for (let ref of refs)
      for (let k of [ref, ref + "-data"]) {
        let a = await dbRead(d, k);
        await append("sheet", a.blob, { sheetKey: k, packing: a.codec }, false);
      }
    if ((await dbRead(d, REV)) !== m.rev)
      throw Error("カード更新中です。再実行してください");
  }
  async function restore(d, a) {
    if (!a.meta && !a.owned && !a.parts.size) return null;
    let local = await read(d),
      m = a.meta;
    if (
      !m ||
      !a.owned ||
      !Array.isArray(m.albums) ||
      !Number.isSafeInteger(m.seq) ||
      !Array.isArray(m.ledger) ||
      !Number.isFinite(m.balance) ||
      m.balance < 0 ||
      Math.abs(m.ledger.reduce((n, r) => n + r.amount, 0) - m.balance) > 0.00001
    )
      throw Error("カード台帳が不正です");
    let extra = [],
      merged = { ...local.series };
    let total = 0;
    for (let [k, r] of Object.entries(a.owned)) {
      let c = m.series[r.career];
      if (
        !c ||
        !Number.isSafeInteger(r.count) ||
        r.count < 1 ||
        r.key !== k ||
        !Array.isArray(r.teams) ||
        !r.teams.length ||
        !Number.isInteger(r.grade) ||
        (r.grade !== rank(r.ova) && !(r.grade === 4 && r.id === c.user)) ||
        !["LIVE", "LEGACY"].includes(r.series) ||
        k !== cardKey(c, r.h, r.id, r.series, r.grade === 4) ||
        !a.parts.has(r.h.ref + "-data")
      )
        throw Error("カード所持情報が不正です");
      total += r.count;
    }
    if (
      total !== m.seq ||
      m.pending?.cards.some((x) => !Object.hasOwn(a.owned, x.k)) ||
      m.albums.some((x) => x.keys.some((k) => !Object.hasOwn(a.owned, k)))
    )
      throw Error("所持枚数・ファイルが不正です");
    for (let [key, c] of Object.entries(m.series)) {
      if (key !== "c" + c.id || c.key !== key) throw Error("シリーズID不正");
      for (let h of c.sheets) {
        if (!/^edition-[a-f0-9-]{36}$/.test(h.ref)) throw Error("カードID不正");
        for (let k of [h.ref, h.ref + "-data"]) {
          let part = a.parts.get(k);
          if (!part) throw Error("カード年度データがありません");
          if (!(await dbRead(d, k))) extra.push([k, part]);
        }
      }
      let prev = merged[key];
      if (
        !prev ||
        (prev.partial && !c.partial) ||
        (!prev.book && c.sheets.length >= prev.sheets.length)
      )
        merged[key] = c;
    }
    for (let [k, part] of a.parts)
      if (
        /^edition-[a-f0-9-]{36}(-data)?$/.test(k) &&
        !extra.some(([x]) => x === k) &&
        !(await dbRead(d, k))
      )
        extra.push([k, part]);
    // Never replay purchases over a divergent or more recent wallet.
    let advance =
      !local.rev ||
      (m.ledger.length > local.ledger.length &&
        local.ledger.every((e, i) => m.ledger[i].id === e.id));
    let next = { ...(advance ? m : local) };
    next.series = merged;
    next.rev = uuid();
    extra.push([META, encode(next)], [REV, next.rev]);
    if (advance) extra.push([OWN, encode(a.owned)]);
    return { extra, rev: local.rev, kept: !advance };
  }
  function probabilities(bins) {
    let lr = bins[4].length ? 0.1 : 0,
      sum = rates
        .slice(0, 4)
        .reduce((n, v, i) => n + (bins[i].length ? v : 0), 0);
    return rates.map((v, i) =>
      i === 4 ? lr : bins[i].length ? (v * (100 - lr)) / sum : 0,
    );
  }
  function draw(bins, odds, random = Math.random) {
    let x = random() * 100;
    for (let i of [4, 3, 2, 1, 0])
      if (odds[i] && (x -= odds[i]) < 1e-12)
        return bins[i][Math.floor(random() * bins[i].length)];
    throw Error("排出対象がありません");
  }
  const cardKey = (c, h, id, series, lr) =>
    encode([
      c.world,
      c.id,
      id,
      h.year,
      h.winter ? "W" : "P",
      series,
      lr ? 1 : 0,
    ]);
  function pool(c, pages, series, alive, compact = false) {
    let all = [];
    for (let [h, page] of pages)
      page.index.forEach(([id, ova, ids, name], i) => {
        if (series === "LIVE" && !alive.has(id)) return;
        let self = id === c.user,
          teams = ids.map((n) => page.clubs[n]);
        for (let lr of self ? [false, true] : [false])
          all.push({
            key: compact ? null : cardKey(c, h, id, series, lr),
            id,
            name,
            ova,
            teams,
            self,
            i,
            h,
            grade: lr ? 4 : rank(ova),
            year: h.year,
            series,
            career: c.key,
            world: c.world,
          });
      });
    return all;
  }
  const matches = (r, k, v) =>
    !v ||
    (fields.includes(k) ? r.teams.some((t) => t[k] === v) : String(r[k]) === v);
  function binsFor(rows, k, v) {
    let bins = grades.map(() => []);
    for (let r of rows) if (matches(r, k, v)) bins[r.grade].push(r);
    return bins;
  }
  async function buy(d, m, owned, bins, n, cost, label, pack = {}) {
    if (
      m.pending ||
      ![1, 10].includes(n) ||
      !prices.includes(cost) ||
      m.balance < n * cost
    )
      throw Error("購入できません");
    let odds = probabilities(bins),
      cards = [],
      cache = new Map();
    // Decode at most one full season at a time, even when opening 50 cards.
    let picks = Array.from({ length: n * 5 }, () => draw(bins, odds));
    // Avoid materializing a long card number for every unowned season at shop entry.
    for (let r of picks)
      r.key ??= cardKey(m.series[r.career], r.h, r.id, r.series, r.grade === 4);
    for (let ref of new Set(
      picks.filter((r) => !owned[r.key]).map((r) => r.h.ref),
    )) {
      let data = await unpack(await dbRead(d, ref + "-data"));
      for (let r of picks) if (r.h.ref === ref) cache.set(r.key, data[r.i]);
    }
    for (let i = 0; i < n * 5; i++) {
      let r = picks[i],
        k = r.key,
        o = owned[k];
      if (!o) {
        let q = cache.get(k),
          s = q.stats[0],
          lv =
            q.stats[1] &&
            !s.pa &&
            !s.pg &&
            (q.stats[1].pa || q.stats[1].pg || q.level === 1)
              ? 1
              : 0;
        o = owned[k] = {
          ...r,
          ...Object.fromEntries(
            ["age", "pos", "role", "dual", "face", "years"].map((a) => [
              a,
              q[a],
            ]),
          ),
          lv,
          s: q.stats[lv],
          level: q.level,
          count: 0,
        };
      }
      cards.push({ k, fresh: !o.count });
      o.count++;
      o.last = ++m.seq;
    }
    m.balance = Math.round((m.balance - cost * n) * 1e6) / 1e6;
    m.ledger.push({
      id: uuid(),
      date: Date.now(),
      label: label + " × " + n,
      amount: -cost * n,
    });
    m.pending = { cards, label, ...pack };
    await commit(d, m, owned);
  }

  const fmt = (n) =>
      Number(n).toLocaleString("ja-JP", { maximumFractionDigits: 6 }),
    title = (c) =>
      c.name +
      " ｜ " +
      (c.book || "現役") +
      " · " +
      c.start +
      "–" +
      (c.end || ""),
    color = (x) => (/^#[0-9a-f]{6}$/i.test(x) ? x : "#275975"),
    style = (t) =>
      `style="--ink:${color(t.colors[0])};--trim:${color(t.colors[1])}"`,
    emblem = (t) =>
      t.logo && /^\.\/art-v2\/[a-z0-9_./-]+\.webp$/i.test(t.logo)
        ? `<img src="${esc(t.logo)}" alt="">`
        : "◆",
    serial = (r) =>
      [...r.key]
        .reduce(
          (n, x) =>
            BigInt.asUintN(64, (n ^ BigInt(x.codePointAt(0))) * 1099511628211n),
          14695981039346656037n,
        )
        .toString(36)
        .toUpperCase()
        .padStart(13, "0"),
    opts = (list, v) =>
      list
        .map(
          ([k, n]) =>
            `<option value="${esc(k)}" ${String(v) === String(k) ? "selected" : ""}>${esc(n)}</option>`,
        )
        .join(""),
    select = (key, list, v) =>
      `<select data-k="${key}" aria-label="${esc(list[0]?.[1] || key)}">${opts(list, v)}</select>`,
    btn = (act, name, arg = "", off = false, cls = "") =>
      `<button class="${cls}" data-act="${act}" data-v="${esc(arg)}" ${off ? "disabled" : ""}>${name}</button>`,
    pair = (a) => a.map((v, i) => [i, v]),
    names = (a) => a.map((v) => [v, v]),
    labels = {
      series: "シリーズ",
      career: "キャリア・本",
      world: "ワールド",
      year: "年度",
      country: "開催国",
      league: "リーグ",
      district: "地区",
      team: "球団",
      pos: "位置",
      grade: "レアリティ",
      self: "本人",
      fav: "お気に入り",
      player: "選手",
    },
    sorters = [
      "獲得順",
      "OVA",
      "レアリティ",
      "年度",
      "選手名",
      "年齢",
      "本塁打",
      "打率",
      "勝利",
      "防御率",
      "奪三振",
      "枚数",
      "古い年度から",
    ],
    scores = [
      (r) => r.last,
      (r) => r.ova,
      (r) => r.grade,
      (r) => r.year,
      null,
      (r) => r.age,
      (r) => r.s.hr,
      (r) => (r.s.ab ? avg(r.s) : -1),
      (r) => r.s.w,
      (r) => (r.s.outs ? -era(r.s) : -Infinity),
      (r) => r.s.pk,
      (r) => r.count,
      (r) => -r.year,
    ];
  function search(all, filters, query, sort) {
    let tests = Object.entries(filters).filter(([, v]) => v),
      q = query.toLowerCase().trim(),
      score = scores[sort];
    return all
      .filter(
        (r) =>
          (!q || r.name.toLowerCase().includes(q)) &&
          tests.every(([k, v]) => matches(r, k, v)),
      )
      .sort(
        score
          ? (a, b) => score(b) - score(a) || b.last - a.last
          : (a, b) => a.name.localeCompare(b.name, "ja"),
      );
  }
  function chime(g) {
    if (
      !soundPrefs.enabled ||
      !soundPrefs.effects ||
      !soundPrefs.effectsVolume ||
      !audioCtx ||
      !uiBus ||
      document.hidden
    )
      return;
    let t = audioCtx.currentTime;
    [0, 4, 7, 12, 16, 19, 24, 28]
      .slice(0, [1, 2, 4, 6, 8][g])
      .forEach((n, i) => {
        let o = audioCtx.createOscillator(),
          a = audioCtx.createGain(),
          start = t + i * 0.075;
        o.type = g === 0 ? "triangle" : "sine";
        o.frequency.value = (330 + g * 40) * 2 ** (n / 12);
        a.gain.setValueAtTime(0.001, start);
        a.gain.exponentialRampToValueAtTime(0.15, start + 0.012);
        a.gain.exponentialRampToValueAtTime(0.001, start + 0.18 + g * 0.1);
        o.connect(a);
        a.connect(uiBus);
        o.start(start);
        o.stop(start + 0.7);
      });
  }
  // Texture coordinates follow dlArtPath and the sorted logo build manifest.
  const logos = new Map(
    [
      "./art-v2/brands/ABL-barnstormers.webp",
      "./art-v2/brands/ABL-bluegrass.webp",
      "./art-v2/brands/ABL-ducks.webp",
      "./art-v2/brands/ABL-ironworks.webp",
      "./art-v2/brands/ABL-palmettos.webp",
      "./art-v2/brands/ABL-prairie-dogs.webp",
      "./art-v2/brands/ABL-red-rivers.webp",
      "./art-v2/brands/ABL-saintsmen.webp",
      "./art-v2/brands/ABL.webp",
      "./art-v2/brands/ABP-bushrangers.webp",
      "./art-v2/brands/ABP-capitals.webp",
      "./art-v2/brands/ABP-crocodiles.webp",
      "./art-v2/brands/ABP-harbourmasters.webp",
      "./art-v2/brands/ABP-quokkas.webp",
      "./art-v2/brands/ABP-wheatbelt.webp",
      "./art-v2/brands/ABP.webp",
      "./art-v2/brands/BBL-bristol-clippers.webp",
      "./art-v2/brands/BBL-cotton-mills.webp",
      "./art-v2/brands/BBL-mersey-sailors.webp",
      "./art-v2/brands/BBL-thames-ravens.webp",
      "./art-v2/brands/BBL.webp",
      "./art-v2/brands/CBB-bandeirantes.webp",
      "./art-v2/brands/CBB-cafeiros.webp",
      "./art-v2/brands/CBB-cariocas.webp",
      "./art-v2/brands/CBB-pinheiros.webp",
      "./art-v2/brands/CBB-planaltos.webp",
      "./art-v2/brands/CBB-tubaroes.webp",
      "./art-v2/brands/CBB.webp",
      "./art-v2/brands/CBP-haihe-riders.webp",
      "./art-v2/brands/CBP-jinling-qilin.webp",
      "./art-v2/brands/CBP-pearl-tigers.webp",
      "./art-v2/brands/CBP-pujiang-sharks.webp",
      "./art-v2/brands/CBP-shushan-pandas.webp",
      "./art-v2/brands/CBP-yanjing-falcons.webp",
      "./art-v2/brands/CBP.webp",
      "./art-v2/brands/CNSB-almendares.webp",
      "./art-v2/brands/CNSB-biseros.webp",
      "./art-v2/brands/CNSB-cafetaleros.webp",
      "./art-v2/brands/CNSB-caimanes.webp",
      "./art-v2/brands/CNSB-cocodrilos.webp",
      "./art-v2/brands/CNSB-embarcaderos.webp",
      "./art-v2/brands/CNSB-galleros.webp",
      "./art-v2/brands/CNSB-lenadores.webp",
      "./art-v2/brands/CNSB-mayabes.webp",
      "./art-v2/brands/CNSB-pinos.webp",
      "./art-v2/brands/CNSB-robles.webp",
      "./art-v2/brands/CNSB-sabuesos.webp",
      "./art-v2/brands/CNSB-sierra-lunes.webp",
      "./art-v2/brands/CNSB-sol-del-este.webp",
      "./art-v2/brands/CNSB-tabaqueros.webp",
      "./art-v2/brands/CNSB-tinajones.webp",
      "./art-v2/brands/CNSB.webp",
      "./art-v2/brands/DBL-baren.webp",
      "./art-v2/brands/DBL-donau-ritter.webp",
      "./art-v2/brands/DBL-motoren.webp",
      "./art-v2/brands/DBL-mowen.webp",
      "./art-v2/brands/DBL-rhein-adler.webp",
      "./art-v2/brands/DBL-steinbocke.webp",
      "./art-v2/brands/DBL.webp",
      "./art-v2/brands/DBPL-azucareros.webp",
      "./art-v2/brands/DBPL-caneros.webp",
      "./art-v2/brands/DBPL-cibaenos.webp",
      "./art-v2/brands/DBPL-gavilanes.webp",
      "./art-v2/brands/DBPL-marineros.webp",
      "./art-v2/brands/DBPL-pelicanos.webp",
      "./art-v2/brands/DBPL.webp",
      "./art-v2/brands/EBL-nile-pharaohs.webp",
      "./art-v2/brands/EBL-pharos.webp",
      "./art-v2/brands/EBL-sphinx.webp",
      "./art-v2/brands/EBL-suez-pilots.webp",
      "./art-v2/brands/EBL.webp",
      "./art-v2/brands/GBL-dunes.webp",
      "./art-v2/brands/GBL-oasis.webp",
      "./art-v2/brands/GBL-pearl-divers.webp",
      "./art-v2/brands/GBL-silk-road.webp",
      "./art-v2/brands/GBL.webp",
      "./art-v2/brands/IBS-adriatici.webp",
      "./art-v2/brands/IBS-aquile.webp",
      "./art-v2/brands/IBS-ducali.webp",
      "./art-v2/brands/IBS-gigli.webp",
      "./art-v2/brands/IBS-officine.webp",
      "./art-v2/brands/IBS-stambecchi.webp",
      "./art-v2/brands/IBS-torri.webp",
      "./art-v2/brands/IBS-tritoni.webp",
      "./art-v2/brands/IBS.webp",
      "./art-v2/brands/JIB-awa-dancers.webp",
      "./art-v2/brands/JIB-echizen-raptors.webp",
      "./art-v2/brands/JIB-iyo-citrus.webp",
      "./art-v2/brands/JIB-kaga-phoenix.webp",
      "./art-v2/brands/JIB-ptarmigans.webp",
      "./art-v2/brands/JIB-ricebirds.webp",
      "./art-v2/brands/JIB-sanuki-arrows.webp",
      "./art-v2/brands/JIB-tosa-whales.webp",
      "./art-v2/brands/JIB.webp",
      "./art-v2/brands/JPBL-bengals.webp",
      "./art-v2/brands/JPBL-bisons.webp",
      "./art-v2/brands/JPBL-breakers.webp",
      "./art-v2/brands/JPBL-falcons.webp",
      "./art-v2/brands/JPBL-griffins.webp",
      "./art-v2/brands/JPBL-ospreys.webp",
      "./art-v2/brands/JPBL-pioneers.webp",
      "./art-v2/brands/JPBL-red-arrows.webp",
      "./art-v2/brands/JPBL-seagulls.webp",
      "./art-v2/brands/JPBL-snowbirds.webp",
      "./art-v2/brands/JPBL-titans.webp",
      "./art-v2/brands/JPBL-wyverns.webp",
      "./art-v2/brands/JPBL.webp",
      "./art-v2/brands/KPB-daehan-knights.webp",
      "./art-v2/brands/KPB-donghae-whales.webp",
      "./art-v2/brands/KPB-haeseong-dockers.webp",
      "./art-v2/brands/KPB-hanbit-bears.webp",
      "./art-v2/brands/KPB-hanul-kestrels.webp",
      "./art-v2/brands/KPB-honam-panthers.webp",
      "./art-v2/brands/KPB-mirae-lynx.webp",
      "./art-v2/brands/KPB-nara-raptors.webp",
      "./art-v2/brands/KPB-seongjin-leopards.webp",
      "./art-v2/brands/KPB-seorin-wizards.webp",
      "./art-v2/brands/KPB.webp",
      "./art-v2/brands/LBE-aceros-del-norte.webp",
      "./art-v2/brands/LBE-azahares.webp",
      "./art-v2/brands/LBE-dracs.webp",
      "./art-v2/brands/LBE-murcielagos.webp",
      "./art-v2/brands/LBE-navarros.webp",
      "./art-v2/brands/LBE-reales.webp",
      "./art-v2/brands/LBE.webp",
      "./art-v2/brands/LFB-caravelles.webp",
      "./art-v2/brands/LFB-dragons.webp",
      "./art-v2/brands/LFB-flamants.webp",
      "./art-v2/brands/LFB-lions.webp",
      "./art-v2/brands/LFB-lumieres.webp",
      "./art-v2/brands/LFB-vignerons.webp",
      "./art-v2/brands/LFB.webp",
      "./art-v2/brands/LIBC-baobabs.webp",
      "./art-v2/brands/LIBC-elephants.webp",
      "./art-v2/brands/LIBC-port-marins.webp",
      "./art-v2/brands/LIBC-savanes.webp",
      "./art-v2/brands/LIBC.webp",
      "./art-v2/brands/LMBP-aceros.webp",
      "./art-v2/brands/LMBP-aguilas.webp",
      "./art-v2/brands/LMBP-alacranes.webp",
      "./art-v2/brands/LMBP-alebrijes.webp",
      "./art-v2/brands/LMBP-algodoneros.webp",
      "./art-v2/brands/LMBP-barramares.webp",
      "./art-v2/brands/LMBP-cacaoteros.webp",
      "./art-v2/brands/LMBP-charros.webp",
      "./art-v2/brands/LMBP-corsarios.webp",
      "./art-v2/brands/LMBP-coyotes.webp",
      "./art-v2/brands/LMBP-dorados.webp",
      "./art-v2/brands/LMBP-ferrocarrileros.webp",
      "./art-v2/brands/LMBP-fronterizos.webp",
      "./art-v2/brands/LMBP-gallos.webp",
      "./art-v2/brands/LMBP-jaguares.webp",
      "./art-v2/brands/LMBP-leones.webp",
      "./art-v2/brands/LMBP-pericos.webp",
      "./art-v2/brands/LMBP-puertos.webp",
      "./art-v2/brands/LMBP-toros.webp",
      "./art-v2/brands/LMBP-venados.webp",
      "./art-v2/brands/LMBP.webp",
      "./art-v2/brands/MBL-apollos.webp",
      "./art-v2/brands/MBL-blackbirds.webp",
      "./art-v2/brands/MBL-bridgemen.webp",
      "./art-v2/brands/MBL-bruins.webp",
      "./art-v2/brands/MBL-copperheads.webp",
      "./art-v2/brands/MBL-corsairs.webp",
      "./art-v2/brands/MBL-empire.webp",
      "./art-v2/brands/MBL-federals.webp",
      "./art-v2/brands/MBL-firebirds.webp",
      "./art-v2/brands/MBL-founders.webp",
      "./art-v2/brands/MBL-gold-rush.webp",
      "./art-v2/brands/MBL-maltsters.webp",
      "./art-v2/brands/MBL-millers.webp",
      "./art-v2/brands/MBL-motors.webp",
      "./art-v2/brands/MBL-navigators.webp",
      "./art-v2/brands/MBL-pilgrims.webp",
      "./art-v2/brands/MBL-presidios.webp",
      "./art-v2/brands/MBL-prospectors.webp",
      "./art-v2/brands/MBL-railmen.webp",
      "./art-v2/brands/MBL-redwings.webp",
      "./art-v2/brands/MBL-riverboats.webp",
      "./art-v2/brands/MBL-sailfish.webp",
      "./art-v2/brands/MBL-scepters.webp",
      "./art-v2/brands/MBL-sentinels.webp",
      "./art-v2/brands/MBL-seraphs.webp",
      "./art-v2/brands/MBL-showmen.webp",
      "./art-v2/brands/MBL-sidewinders.webp",
      "./art-v2/brands/MBL-stingrays.webp",
      "./art-v2/brands/MBL-summits.webp",
      "./art-v2/brands/MBL-wranglers.webp",
      "./art-v2/brands/MBL.webp",
      "./art-v2/brands/MFA.webp",
      "./art-v2/brands/NBL-amers-knights.webp",
      "./art-v2/brands/NBL-canals.webp",
      "./art-v2/brands/NBL-dockers.webp",
      "./art-v2/brands/NBL-dom-towers.webp",
      "./art-v2/brands/NBL-gears.webp",
      "./art-v2/brands/NBL-polders.webp",
      "./art-v2/brands/NBL-sparrows.webp",
      "./art-v2/brands/NBL-stags.webp",
      "./art-v2/brands/NBL.webp",
      "./art-v2/brands/RBL-kremlin-falcons.webp",
      "./art-v2/brands/RBL-neva-mariners.webp",
      "./art-v2/brands/RBL-siberian-wolves.webp",
      "./art-v2/brands/RBL-volga-leopards.webp",
      "./art-v2/brands/RBL.webp",
      "./art-v2/brands/SABP-cape-storm.webp",
      "./art-v2/brands/SABP-dolphins.webp",
      "./art-v2/brands/SABP-jacarandas.webp",
      "./art-v2/brands/SABP-rand-miners.webp",
      "./art-v2/brands/SABP.webp",
      "./art-v2/brands/SBP-dates.webp",
      "./art-v2/brands/SBP-desert-spears.webp",
      "./art-v2/brands/SBP-oilmen.webp",
      "./art-v2/brands/SBP-red-sea-pilots.webp",
      "./art-v2/brands/SBP.webp",
      "./art-v2/brands/TPBA-central-lions.webp",
      "./art-v2/brands/TPBA-fort-city-phoenix.webp",
      "./art-v2/brands/TPBA-haiyue-whales.webp",
      "./art-v2/brands/TPBA-harbor-eagles.webp",
      "./art-v2/brands/TPBA-northgate-dragons.webp",
      "./art-v2/brands/TPBA-skyward-apes.webp",
      "./art-v2/brands/TPBA.webp",
      "./art-v2/brands/VBL-bucaneros.webp",
      "./art-v2/brands/VBL-caballeros.webp",
      "./art-v2/brands/VBL-condors.webp",
      "./art-v2/brands/VBL-delfines.webp",
      "./art-v2/brands/VBL-industriales.webp",
      "./art-v2/brands/VBL-perleros.webp",
      "./art-v2/brands/VBL-petroleros.webp",
      "./art-v2/brands/VBL-turpiales.webp",
      "./art-v2/brands/VBL.webp",
      "./art-v2/winter/AFWL-0.webp",
      "./art-v2/winter/AFWL-1.webp",
      "./art-v2/winter/AFWL-2.webp",
      "./art-v2/winter/AFWL-3.webp",
      "./art-v2/winter/AFWL-4.webp",
      "./art-v2/winter/AFWL-5.webp",
      "./art-v2/winter/AWL-0.webp",
      "./art-v2/winter/AWL-1.webp",
      "./art-v2/winter/AWL-2.webp",
      "./art-v2/winter/AWL-3.webp",
      "./art-v2/winter/AWL-4.webp",
      "./art-v2/winter/AWL-5.webp",
      "./art-v2/winter/HWL-0.webp",
      "./art-v2/winter/HWL-1.webp",
      "./art-v2/winter/HWL-2.webp",
      "./art-v2/winter/HWL-3.webp",
      "./art-v2/winter/HWL-4.webp",
      "./art-v2/winter/HWL-5.webp",
      "./art-v2/winter/SWL-0.webp",
      "./art-v2/winter/SWL-1.webp",
      "./art-v2/winter/SWL-2.webp",
      "./art-v2/winter/SWL-3.webp",
      "./art-v2/winter/SWL-4.webp",
      "./art-v2/winter/SWL-5.webp",
      "./art-v2/winter/AFWL.webp",
      "./art-v2/winter/AWL.webp",
      "./art-v2/winter/HWL.webp",
      "./art-v2/winter/SWL.webp",
    ].map((v, i) => [v, i]),
  );
  const sheets = {};
  function warm() {
    for (let type of ["faces", "logos"]) {
      if (sheets[type] && !sheets[type].failed) continue;
      let img = (sheets[type] = new Image());
      img.fetchPriority = "low";
      img.onerror = () => {
        img.failed = true;
        document
          .querySelectorAll('.ed-sprite[data-sheet="' + type + '"]')
          .forEach((el) => {
            if (!el.querySelector("img")) {
              let fallback = new Image();
              fallback.src = el.dataset.original;
              el.append(fallback);
            }
          });
      };
      img.src = "./" + type + "-v1.webp";
    }
  }
  function sprite(type, i, url, full = false, classes = "") {
    let [cols, rows] = type === "faces" ? [20, 16] : [18, 15];
    if (
      !Number.isInteger(i) ||
      i < 0 ||
      i >= cols * rows ||
      sheets[type]?.failed
    )
      return (
        '<img class="' +
        classes +
        '" src="' +
        esc(url) +
        '" decoding="async" alt="">'
      );
    let x = (100 * (i % cols)) / (cols - 1),
      y = (100 * Math.floor(i / cols)) / (rows - 1);
    return (
      '<span class="ed-sprite ' +
      classes +
      '" data-sheet="' +
      type +
      '" data-original="' +
      esc(url) +
      '" style="background-position:' +
      x +
      "% " +
      y +
      '%">' +
      (full
        ? '<img src="' +
          esc(url) +
          '" fetchpriority="high" decoding="async" alt="">'
        : "") +
      "</span>"
    );
  }
  function badge(file, label) {
    let url = "./art-v2/brands/" + file + ".webp";
    if (!sheets.logos?.naturalWidth || !logos.has(url)) return "";
    return (
      '<span class="clublogo scoreLogo ed-badge" role="img" aria-label="' +
      label +
      '">' +
      sprite("logos", logos.get(url), url) +
      "</span>"
    );
  }
  function faceThumb(i) {
    return sprite("faces", i, dlArtPath(i), false, "dlFaceBase");
  }
  function front(r, c, full = false) {
    let t = r.teams.at(-1),
      s = r.s,
      stats = (
        r.dual || r.role === "B"
          ? [
              ["AVG", s.ab ? dec(avg(s)) : "—"],
              ["HR", s.hr],
              ["RBI", s.rbi],
              ["OPS", s.pa ? dec(ops(s)) : "—"],
            ]
          : []
      ).concat(
        r.dual || r.role === "P"
          ? [
              ["W", s.w],
              ["ERA", s.outs ? era(s).toFixed(2) : "—"],
              ["K", s.pk],
              ["SV", s.sv],
            ]
          : [],
      );
    return `<div class="ed-card g${+r.grade}" ${style(t)}><div class="ed-print">
 <div class="ed-photo">${Number.isInteger(r.face) ? sprite("faces", r.face, dlArtPath(r.face), full) : ""}</div>
 <div class="ed-top"><b>THE LEGACY <i>◆</i> ${esc(r.series)}</b><strong>${grades[r.grade]}</strong></div>
 <div class="ed-year">${+r.year}　${r.years ? +r.years + "年目" : "年次不明"}</div>
 <div class="ed-ova"><small>OVA</small>${+r.ova}</div>
 <div class="ed-base"><div class="ed-club">${logos.has(t.logo) ? sprite("logos", logos.get(t.logo), t.logo, full) : emblem(t)}</div>
 <div class="ed-pos">${esc(r.pos)}　·　${r.h.winter ? "WINTER" : r.level == null && !s.pa && !s.pg ? "階級未記録" : tierName(r.lv)}</div>
 <strong style="font-size:${Math.min(8.1, 128 / Math.max(1, r.name.length))}cqw">${esc(r.name)}</strong>
 <div class="ed-team">${esc(t.team)}<br>${esc(t.league)}</div>
 <div class="ed-stats">${stats.map(([n, v]) => `<div><small>${n}</small>${esc(v)}</div>`).join("")}</div>
 <div class="ed-id"><span>${esc(c.name)} · ${+c.start}</span> #${serial(r)}</div></div></div></div>`;
  }
  function reverse(r, q, c) {
    let skills = [],
      s = r.s,
      rows = (kind, values) =>
        kind.forEach((k, i) => {
          if (Number.isFinite(values[i]))
            skills.push([k, Math.round(values[i])]);
        });
    if (r.dual || r.role === "B") rows(BATLAB, q.bat);
    if (r.dual || r.role === "P")
      rows(PITLAB, [
        ...q.pit.slice(0, 3),
        q.breaking ?? q.pit[3],
        q.pit[4],
        q.stability,
      ]);
    let peak = [...skills].sort((a, b) => b[1] - a[1])[0],
      t = r.teams.at(-1),
      metrics = (a) =>
        '<div class="ed-data">' +
        a.map(([n, v]) => `<span>${esc(n)} <b>${esc(v)}</b></span>`).join("") +
        "</div>",
      line = (s) =>
        metrics(
          [
            ...(r.role === "B" || r.dual || s.pa ? FIELDS_B : []),
            ...(r.role === "P" || r.dual || s.pg ? FIELDS_P : []),
          ]
            .filter(([, k]) => k !== "war")
            .map(([n, k]) => [n, disp(s, k)]),
        ),
      route = r.teams.map((t) => t.team).join(" → ");
    return `<article class="ed-back" ${style(t)}><b>${+r.year}　${esc(r.series)}　#${serial(r)}</b><h2>${esc(r.name)}</h2>
 ${esc(q.nat ? nationName(q.nat) : "国籍未記録")} ・ ${+q.age}歳 ・ ${esc(r.pos)} ${esc(q.hand || "")}<p>${esc(t.league)}<br>${esc(route)}</p>
 <p>${esc(t.team)}でシーズンを終えた${esc(r.name)}。${peak ? esc(peak[0]) + "は" + peak[1] + "。" : ""}${s.pg ? +s.pg + "登板で" + s.pk + "奪三振。" : ""}${s.pa ? +s.pa + "打席で" + s.h + "安打。" : ""}</p>
 <b>受賞　${esc(q.honors.join(" ／ ") || "記録なし")}</b>
 <h4>SEASON RATINGS ・ OVA ${+r.ova}</h4>${metrics(skills)}${esc((q.pitches || []).join(" ／ "))} ${q.recovery != null ? "回復力 " + Math.round(q.recovery) : ""}
 ${q.stats.map((a, i) => `<h4>${r.h.winter ? "冬季" : tierName(i)} ・ 年度成績</h4>${line(a)}${q.lines ? q.lines.map((x, j) => `<details><summary>${esc(r.teams[j].team)} ・ 在籍期間 ${j + 1}</summary>${line(x[i])}</details>`).join("") : ""}`).join("")}
 ${q.post ? "<details><summary>冬季プレーオフ</summary>" + line(q.post) + "</details>" : ""}
 <p>${esc(title(c))}　#${serial(r)}</p>${q.old ? "旧記録から復元。能力値は当時の保存精度で集計。" : ""}</article>`;
  }
  function wrapper(series, name, t, k) {
    let legacy = series === "LEGACY",
      icon = "◆",
      colors = legacy ? ["#562138", "#f3c47b"] : ["#08435b", "#6ef3df"];
    if (t && k) {
      colors = t.winter
        ? [DLW_DEFS[t.div].color, "#eddbb0"]
        : leagueBrand(t.l).slice(3, 5);
      icon = t.winter
        ? `<img src="./art-v2/winter/${DLW_DEFS[t.div].id}.webp" alt="">`
        : leagueLogo(t.l);
      if (k === 4) {
        colors = t.colors;
        icon = emblem(t);
      }
    }
    return `<div class="ed-wrap ${legacy ? "ed-legacy" : ""}" ${style({ colors })}><div>THE LEGACY</div><strong>${series}</strong><small>BASEBALL　/　SERIES</small><span>${icon}</span><b>${esc(name)}</b><small>5 CARDS ・ FIRST EDITION</small></div>`;
  }
  function values(all, k) {
    let set = new Set();
    for (let r of all)
      if (fields.includes(k)) {
        for (let t of r.teams) if (t[k]) set.add(t[k]);
      } else if (r[k] != null) set.add(String(r[k]));
    return [...set].sort();
  }
  function caption(c) {
    return (
      title(c) +
      (c.partial ? "（旧版・本人のみ）" : "") +
      " · " +
      c.world.slice(-6)
    );
  }
  async function open() {
    if (busy || document.getElementById("editions")) return;
    warm();
    let box = document.createElement("dialog");
    box.id = "editions";
    box.innerHTML = "カードを読み込み中…";
    document.body.append(box);
    box.showModal();
    let locked = true;
    box.oncancel = (e) => {
      if (locked) e.preventDefault();
    };
    box.onclose = () => box.remove();
    try {
      let d = await db(),
        manifest = world ? null : await dbRead(d, SAVE_MANIFEST);
      let saved = manifest?.catalog,
        w = world || (saved ? null : await loadWorld()),
        books = await loadLegacyBooks(d);
      if (w) initArchive(w);
      let state = saved || (w ? catalogState(w) : {}),
        live = state.live || "",
        alive = new Set(state.alive);
      let m = await sync(
        d,
        w,
        w?.careerEnded ? books.find((b) => b.id === legacyId(w)) : null,
        books,
      );
      // Migrate old saves once, only if the active save has not changed.
      if (!world && w && manifest?.format === 3) {
        let tx = d.transaction("save", "readwrite"),
          st = tx.objectStore("save"),
          q = st.get(SAVE_MANIFEST);
        q.onsuccess = () => {
          if (backupManifestStamp(q.result) === backupManifestStamp(manifest))
            st.put({ ...manifest, catalog: state }, SAVE_MANIFEST);
        };
      }
      let owned = await holdings(d),
        all = Object.values(owned),
        series = live ? "LIVE" : "LEGACY",
        book = "",
        kind = 0,
        val = "",
        page = 0,
        tab = m.pending ? "開封" : "ショップ",
        filters = {},
        query = "",
        sort = 0,
        album = 0,
        detail = null,
        back = false,
        large = false,
        group = "grade",
        focus = "",
        shown = new Set(),
        unsealed = false,
        reveal = "",
        pages = [],
        rows = [],
        bins = [],
        source = "",
        selection = "",
        info = null,
        savedScroll = 0;
      let catalogs = Object.values(m.series).filter((c) => c.book),
        current = () => m.series[series === "LIVE" ? live : book],
        file = () => m.albums[album],
        tabs = ["ショップ", "所持カード", "ファイル", "収集率", "履歴"],
        careerList = catalogs.map((c) => [c.key, caption(c)]);
      book = careerList[0]?.[0] || "";
      async function load() {
        let c = current(),
          key = series + (c?.key || "");
        if (source === key) return;
        pages = [];
        let sources = c?.sheets || [];
        if (series === "LIVE" && c) {
          let past = Object.values(m.series)
            .filter((x) => x.world === c.world && x.key !== c.key && !x.partial)
            .flatMap((x) => x.sheets)
            .filter((h) => h.year < c.start);
          sources = [
            ...new Map(
              [...past, ...sources].map((h) => [h.year + "-" + h.winter, h]),
            ).values(),
          ];
        }
        let selectedSheets = sources.filter(
          (h) =>
            series === "LEGACY" ||
            h.year < state.year ||
            (h.year === state.year &&
              (h.winter ? state.winterClosed : state.seasonClosed)),
        );
        for (let i = 0; i < selectedSheets.length; i += 3) {
          pages.push(
            ...(await Promise.all(
              selectedSheets
                .slice(i, i + 3)
                .map(async (h) => [h, await unpack(await dbRead(d, h.ref))]),
            )),
          );
        }
        rows = pool(c, pages, series, alive, true);
        pages = [];
        source = key;
      }
      function switcher() {
        return (
          `<div class="ed-row">${["LIVE", "LEGACY"].map((a) => btn("series", a + " SERIES", a, false, series === a ? "on" : "")).join("")}</div>` +
          (series === "LIVE"
            ? `<p>${live ? esc(state.name) + " ｜ 現役選手の確定年度" : "進行中のキャリアがありません"}</p>`
            : careerList.length
              ? select("book", careerList, book)
              : "<p>本の完成後に解放されます。旧版で年度情報のない本は対象外です。</p>")
        );
      }
      function shop() {
        let key = fields[kind],
          options = kind ? values(rows, key) : [];
        if (kind === 2)
          options = [
            ...new Set(
              rows.flatMap((r) =>
                r.teams
                  .filter((t) => t.winter || [0, 1, 2].includes(t.l))
                  .map((t) => t.league),
              ),
            ),
          ].sort();
        if (!options.includes(val)) val = options[0] || "";
        bins = kind && !val ? grades.map(() => []) : binsFor(rows, key, val);
        let odds = probabilities(bins),
          cost = prices[kind],
          size = bins.reduce((n, b) => n + b.length, 0),
          team = bins
            .find((a) => a.length)?.[0]
            .teams.find((t) => t[key] === val),
          label = val || (kind ? "対象なし" : "WORLD");
        return (
          switcher() +
          `<div class="ed-row">${select("kind", pair(pick.map((p, i) => p + " · " + prices[i] + " C")), kind)}${kind ? select("val", names(options), val) : ""}</div>
  <section class="ed-store">${wrapper(series, label, team, kind)}<div><small>5 CARDS / PACK</small><h2>${cost} C</h2>
  ${btn("buy", "1パック購入", 1, !size || m.balance < cost, "on")}${btn("buy", "10パック・" + fmt(cost * 10) + " C", 10, !size || m.balance < cost)}
  <p>${size ? fmt(size) + "種類 ・ " + fmt(new Set(bins.flat().map((r) => r.id)).size) + "人" : "対象の確定年度なし"}</p></div></section>
  <div class="ed-odds">${bins.map((a, i) => `<span>${grades[i]}<b>${+odds[i].toFixed(4)}%</b>${fmt(a.length)}種</span>`).join("")}</div>
  <p>1枚ごとの抽選率（重複あり）　LRは本人限定。<br>N 〜59　R 60–74　SR 75–84　UR 85〜<br>年度確定時に年俸100万円につき1コイン。設定の完全バックアップでカードも保存できます。</p>`
        );
      }
      function tile(r, tag = "") {
        return `<div class="ed-tile">${btn("detail", front(r, m.series[r.career]), r.key, false, "ed-plain")}<div>${tag} ${r.fav ? "★ " : ""} ${grades[r.grade]} ・ ×${r.count}</div></div>`;
      }
      function paginate(a, n, render, cls = "ed-grid") {
        let max = Math.max(1, Math.ceil(a.length / n));
        page = Math.max(0, Math.min(max - 1, page));
        return (
          (max > 1
            ? `<div class="ed-row">${btn("turn", "‹", -1, !page)}<span>${page + 1} / ${max}</span>${btn("turn", "›", 1, page + 1 === max)}</div>`
            : "") +
          `<div class="${cls}">${
            a
              .slice(page * n, page * n + n)
              .map((r, i) => render(r, i + page * n))
              .join("") || "<p>該当なし</p>"
          }</div>`
        );
      }
      function opening() {
        let a = m.pending.cards,
          done = shown.size === a.length;
        return (
          `<p>${esc(m.pending.label)} ・ ${a.length}枚</p><div class="ed-row">${
            done
              ? btn("finish", "コレクションへ", "", "", "on") +
                btn("finish", "次のパックへ", "shop")
              : btn("all", "演出スキップ・すべて表示") +
                (unsealed
                  ? btn(
                      "flip",
                      "次の1枚",
                      a.findIndex((_, i) => !shown.has(i)),
                      false,
                      "on",
                    )
                  : "")
          }</div>` +
          (!unsealed
            ? `<div class="ed-stage">${wrapper(owned[a[0].k].series, m.pending.pack || "WORLD", m.pending.team, m.pending.kind)}${btn("tear", "パックを開く", "", "", "on")}</div>`
            : (reveal && (!done || owned[reveal].grade >= 2)
                ? `<div class="ed-spot g${owned[reveal].grade}">${front(owned[reveal], m.series[owned[reveal].career], true)}</div>`
                : "") +
              `<div class="ed-grid ${done ? "" : "ed-deal"}">${a.map(({ k, fresh }, i) => (shown.has(i) ? tile(owned[k], fresh ? "NEW" : "重複") : btn("flip", "◆<br>THE<br>LEGACY", i, false, "ed-down"))).join("")}</div>`)
        );
      }
      function collection() {
        let result = search(all, filters, query, sort).filter(
            (r) => !focus || encode([r.world, r.id]) === focus,
          ),
          counts = grades.map(() => 0);
        for (let r of all) counts[r.grade] += r.count;
        return `<p>合計 ${fmt(m.seq)}枚　${fmt(all.length)}種　重複 ${fmt(m.seq - all.length)}枚<br>${counts.map((n, i) => grades[i] + " " + fmt(n)).join("　")}</p>
  <div class="ed-row"><input type="search" id="ed-search" placeholder="選手名を検索" value="${esc(query)}">${btn("search", "検索")}${btn("clear", "解除")}</div>
  <details ${selection ? "open" : ""}><summary>絞り込み ・ ${fmt(result.length)}種 ${focus ? "／ 選手別" : ""}</summary><div class="ed-options">${Object.keys(
    labels,
  )
    .slice(0, -1)
    .map((k) =>
      select(
        "f-" + k,
        [
          ["", labels[k]],
          ...(["self", "fav"].includes(k)
            ? [["true", "該当のみ"]]
            : values(all, k).map((v) => [
                v,
                k === "career"
                  ? caption(m.series[v])
                  : k === "grade"
                    ? grades[v]
                    : v,
              ])),
        ],
        filters[k],
      ),
    )
    .join("")}</div></details>
  ${select("sort", pair(sorters), sort)}${paginate(result, 18, (r) => tile(r, r.last > m.seq - 5 ? "直近" : ""))}`;
      }
      function albums() {
        let a = file(),
          cover = owned[a?.cover];
        return (
          btn("new", "＋ 新しいファイル") +
          (a
            ? select("album", pair(m.albums.map((x) => x.name)), album) +
              `<div class="ed-cover">${cover ? btn("detail", front(cover, m.series[cover.career]), cover.key, false, "ed-plain") : ""}<div><small>THE LEGACY　/　VOL. ${album + 1}</small><h2>${esc(a.name)}</h2>${a.keys.length} 枚　${btn("rename", "改名")}</div></div>
  <p>所持カードの詳細画面から収納・移動できます。</p>` +
              paginate(
                a.keys,
                9,
                (k, i) =>
                  `<div>${tile(owned[k])}<div class="ed-row">${btn("left", "‹", i, !i)}${btn("right", "›", i, i === a.keys.length - 1)}</div></div>`,
                "ed-grid ed-sleeve",
              )
            : "")
        );
      }
      function progress() {
        let map = new Map(),
          ended = 0,
          held = 0,
          available = new Set();
        for (let r of rows) {
          let key =
            r.key ??
            cardKey(m.series[r.career], r.h, r.id, r.series, r.grade === 4);
          let hit = !!owned[key];
          if (hit) available.add(key);
          if (hit) held++;
          let keys = fields.includes(group)
            ? [...new Set(r.teams.map((t) => t[group]))]
            : [
                group === "player"
                  ? r.name + " #" + r.id
                  : group === "grade"
                    ? grades[r.grade]
                    : group === "career"
                      ? caption(current())
                      : r[group],
              ];
          for (let k of keys)
            if (k) {
              let a = map.get(k) || [0, 0];
              a[0] += Number(hit);
              a[1]++;
              map.set(k, a);
            }
        }
        if (series === "LIVE")
          ended = all.filter(
            (r) => r.series === "LIVE" && !available.has(r.key),
          ).length;
        let fraction = (a, b) =>
          fmt(a) +
          " / " +
          fmt(b) +
          "　" +
          (b ? ((a * 100) / b).toFixed(2) + "%" : "—");
        return (
          switcher() +
          `<h3>${fraction(held, rows.length)}</h3>${series === "LIVE" ? "<p>排出終了・別キャリアの所持カード " + ended + "種は集計外</p>" : ""}` +
          select(
            "group",
            [
              "series",
              "career",
              "country",
              "league",
              "team",
              "year",
              "player",
              "grade",
            ].map((k) => [k, labels[k]]),
            group,
          ) +
          paginate(
            [...map],
            40,
            ([k, [a, b]]) =>
              `<p>${esc(k)}　${fraction(a, b)}<progress max="${b}" value="${a}"></progress></p>`,
            "ed-list",
          )
        );
      }

      function view() {
        let r = detail,
          c = m.series[r.career],
          a = file(),
          has = a?.keys.includes(r.key);
        return `<div class="ed-row">${btn("back", "‹ 戻る")}${btn("reverse", back ? "表面" : "裏面")}${btn("zoom", large ? "縮小" : "拡大")}${btn("fav", r.fav ? "★" : "☆")}</div>
  <div class="ed-view ${large ? "ed-large" : ""}">${back ? reverse(r, info, c) : front(r, c, true)}</div>
  <div class="ed-row">${btn("player", "この選手の年度別", "", !!m.pending && shown.size < m.pending.cards.length)}${btn("new", "＋ ファイル作成")}</div>
  ${
    a
      ? select("album", pair(m.albums.map((x) => x.name)), album) +
        `<div class="ed-row">${btn("place", has ? "外す" : "収納")}${btn("cover", "表紙に設定")}</div>` +
        (has && m.albums.length > 1
          ? `<div class="ed-row"><select id="ed-dest">${opts(
              pair(m.albums.map((x) => x.name)).filter(([i]) => i !== album),
              -1,
            )}</select>${btn("move", "移動")}</div>`
          : "")
      : ""
  }
  <p>${esc(caption(c))} ｜ 所持 ${r.count}枚</p>`;
      }
      function render() {
        let body = detail
          ? view()
          : tab === "開封"
            ? opening()
            : tab === tabs[0]
              ? shop()
              : tab === tabs[1]
                ? collection()
                : tab === tabs[2]
                  ? albums()
                  : tab === tabs[3]
                    ? progress()
                    : paginate(
                        [...m.ledger].reverse(),
                        40,
                        (e) =>
                          `<p>${new Date(e.date).toLocaleDateString("ja-JP")}　${esc(e.label)}　<b>${e.amount > 0 ? "+" : ""}${fmt(e.amount)} C</b></p>`,
                        "ed-list",
                      );
        box.innerHTML = `<div class="ed-shell"><header><b>◆ EDITIONS</b><span>◉ ${fmt(m.balance)} C</span>${btn("close", "閉じる")}</header>
  ${detail || tab === "開封" ? "" : `<div class="ed-row ed-tabs">${tabs.map((t) => btn("tab", t, t, false, tab === t ? "on" : "")).join("")}</div>`}
  ${body}</div>`;
      }
      function clear() {
        query = focus = selection = "";
        sort = 0;
        filters = {};
        page = 0;
      }
      function remove(a, k) {
        a.keys = a.keys.filter((x) => x !== k);
        if (a.cover === k) a.cover = null;
      }
      async function run(fn) {
        if (locked) return;
        locked = true;
        box.setAttribute("aria-busy", "true");
        try {
          await fn();
          if (box.open) render();
        } catch (e) {
          box.close();
          console.error(e);
          alert(
            "カード処理を完了できませんでした。再度開いてください。" +
              e.message,
          );
        } finally {
          locked = false;
          box.removeAttribute("aria-busy");
        }
      }
      box.onchange = (e) => {
        let k = e.target.dataset.k,
          v = e.target.value;
        if (!k) return;
        run(async () => {
          page = 0;
          if (k === "book") {
            book = v;
            kind = 0;
            await load();
          }
          if (k === "kind") {
            kind = +v;
            val = "";
          }
          if (k === "val") val = v;
          if (k === "album") album = +v;
          if (k === "sort") sort = +v;
          if (k === "group") group = v;
          if (k.startsWith("f-")) {
            selection = "yes";
            filters[k.slice(2)] = v;
          }
        });
      };
      box.onkeydown = (e) => {
        if (e.target.id === "ed-search" && e.key === "Enter")
          box.querySelector("[data-act=search]").click();
      };
      box.onclick = (e) => {
        let b = e.target.closest("[data-act]");
        if (!b) return;
        let { act, v } = b.dataset,
          a = file(),
          k = detail?.key;
        run(async () => {
          let save = false,
            saveOwned = false;
          switch (act) {
            case "close":
              box.close();
              return;
            case "tab":
              tab = v;
              page = 0;
              if (tab === tabs[3] || tab === tabs[0]) await load();
              break;
            case "series":
              series = v;
              kind = page = 0;
              await load();
              break;
            case "buy": {
              if (
                !confirm(
                  series +
                    " " +
                    (val || "ワールド") +
                    " " +
                    v +
                    "パックを " +
                    fmt(prices[kind] * v) +
                    " C で購入しますか？",
                )
              )
                return;
              let t = bins
                .find((x) => x.length)?.[0]
                .teams.find((t) => t[fields[kind]] === val);
              await buy(
                d,
                m,
                owned,
                bins,
                +v,
                prices[kind],
                series + " ・ " + current().name + " ・ " + (val || "ワールド"),
                { pack: val, kind, team: t },
              );
              all = Object.values(owned);
              shown.clear();
              unsealed = false;
              reveal = "";
              tab = "開封";
              box.scrollTop = 0;
              break;
            }
            case "tear":
              chime(1);
              box.querySelector(".ed-stage").classList.add("ed-tear");
              await new Promise((r) => setTimeout(r, 440));
              unsealed = true;
              break;
            case "flip":
              if (!shown.has(+v)) {
                shown.add(+v);
                reveal = m.pending.cards[v].k;
                box.scrollTop = 0;
                chime(owned[reveal].grade);
              }
              break;
            case "all":
              reveal = "";
              unsealed = true;
              shown = new Set(m.pending.cards.map((_, i) => i));
              break;
            case "finish":
              delete m.pending;
              save = true;
              tab = v ? tabs[0] : tabs[1];
              clear();
              if (v) await load();
              break;
            case "turn":
              page += +v;
              box.scrollTop = 0;
              break;
            case "search":
              query = box.querySelector("#ed-search").value;
              page = 0;
              break;
            case "clear":
              clear();
              break;
            case "detail":
              savedScroll = box.scrollTop;
              box.scrollTop = 0;
              detail = owned[v];
              back = large = false;
              info = null;
              break;
            case "reverse":
              if (!info)
                info = (await unpack(await dbRead(d, detail.h.ref + "-data")))[
                  detail.i
                ];
              back = !back;
              break;
            case "zoom":
              large = !large;
              break;
            case "back":
              detail = null;
              requestAnimationFrame(() => (box.scrollTop = savedScroll));
              break;
            case "player":
              if (m.pending) {
                if (shown.size < m.pending.cards.length) return;
                delete m.pending;
                save = true;
              }
              clear();
              focus = encode([detail.world, detail.id]);
              detail = null;
              sort = 12;
              tab = tabs[1];
              break;
            case "fav":
              detail.fav = !detail.fav;
              saveOwned = save = true;
              break;
            case "rename":
            case "new": {
              let name = prompt(
                "ファイル名",
                act === "new" ? "" : a.name,
              )?.trim();
              if (!name) return;
              if (act === "new") {
                album = m.albums.push({ name, keys: [] }) - 1;
                page = 0;
              } else a.name = name;
              save = true;
              break;
            }
            case "cover":
              if (!a.keys.includes(k)) a.keys.push(k);
              a.cover = k;
              save = true;
              break;
            case "place":
              if (a.keys.includes(k)) remove(a, k);
              else a.keys.push(k);
              save = true;
              break;
            case "move": {
              let dest = m.albums[+box.querySelector("#ed-dest").value];
              if (!dest.keys.includes(k)) dest.keys.push(k);
              remove(a, k);
              save = true;
              break;
            }
            case "left":
            case "right": {
              let j = +v + (act === "left" ? -1 : 1);
              a.keys.splice(j, 0, a.keys.splice(+v, 1)[0]);
              page = Math.floor(j / 9);
              save = true;
              break;
            }
          }
          if (save) await commit(d, m, saveOwned ? owned : null);
        });
      };
      box.onpointermove = (e) => {
        let card = e.target.closest(".ed-view .ed-card");
        if (!card) return;
        let rect = card.getBoundingClientRect(),
          x = (e.clientX - rect.left) / rect.width,
          y = (e.clientY - rect.top) / rect.height;
        card.style.setProperty("--x", 100 * x + "%");
        card.style.setProperty("--y", 100 * y + "%");
        card.style.transform = `perspective(900px) rotateY(${(x - 0.5) * 18}deg) rotateX(${(0.5 - y) * 18}deg)`;
      };
      box.onpointerout = (e) => {
        let card = e.target.closest(".ed-card");
        if (card && !card.contains(e.relatedTarget)) card.style.transform = "";
      };
      if (!m.pending) await load();
      render();
      locked = false;
    } catch (e) {
      box.close();
      console.error(e);
      alert("カードを読み込めません。" + e.message);
    }
  }
  window.addEventListener("load", () => setTimeout(warm, 450), { once: true });
  document.addEventListener("DOMContentLoaded", () =>
    document
      .querySelectorAll(".editionOpen")
      .forEach((b) => (b.onclick = open)),
  );
  return {
    badge,
    faceThumb,
    preserveSalary,
    sync,
    backup,
    guard,
    restore,
    read,
    holdings,
    pool,
    unpack,
    draw,
    binsFor,
    buy,
    probabilities,
    rank,
    credit,
    search,
    open,
  };
})();
