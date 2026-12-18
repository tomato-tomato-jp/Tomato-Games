/* THE LEGACY • First Edition. Immutable season sheets, independent album and ledger. */
const Editions = (() => {
  "use strict";
  const META = "editions-1",
    OWN = "editions-owned",
    REV = "editions-revision",
    grades = ["N", "R", "SR", "UR", "LR", "WBC"],
    rates = [65, 25, 8, 1.9, 0.1],
    // Rows are the drawn rarity. Columns are OVA bands (N, R, SR, UR floors).
    bandWeights = [
      [100],
      [25, 75],
      [10, 30, 60],
      [5, 20, 45, 30],
    ],
    prices = [300, 450, 600, 900, 1500],
    packPrice = (series, kind = 0) => series === "SPECIAL" ? 500 : prices[kind],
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
  function commit(d, m, owned, extra = [], signal) {
    if (signal?.aborted) throw Error("受け取りを中断しました");
    return new Promise((resolve, reject) => {
      let tx = d.transaction("save", "readwrite"),
        st = tx.objectStore("save");
      signal?.addEventListener("abort", () => {
        try { tx.abort(); } catch { /* Already settled. */ }
      }, { once:true });
      tx.oncomplete = () => { resolve(); if(typeof autoProtectStorage==="function")autoProtectStorage(); };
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
        origin:snap?.battleOrigin,field:snap?.field,usage:snap?.usage,splits:snap?.splits,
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
    if (typeof pack.text === "string") return parse(pack.text);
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
    await importWade(d,m,manifest);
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
    return c.sheets.length || isWade(c) ? c : null;
  }
  const isWade = (c) => !!c?.book && /^wade\s+justice$/i.test(displayName(c.name).trim());
  const archiveSheets = (c) => [...c.sheets, ...(c.wbc || [])];
  // Frozen tournament rows only. The shared edition has no career save or legacy book.
  const sharedId = "wbc-wade-2027-v1", sharedKey = "c" + sharedId;
  async function sharedWade() {
    const response = await fetch("./wade-wbc-v1.bin");
    if (!response.ok) throw Error("WBCパックの配信データを取得できません。");
    const seasons = await unpack({codec:"gzip", blob:await response.blob()});
    const c = {id:sharedId,key:sharedKey,world:"4088788654-mxqgte5t",user:2520,
      name:"Wade Justice",start:2027,end:2049,sheets:[],wbc:[]};
    const parts = new Map();
    if (seasons.length !== 6) throw Error("WBC大会数が一致しません");
    for (const [i,{year,index,clubs,details}] of seasons.entries()) {
      if (year !== 2027 + i*4 || !index.length || index.length !== details.length)
        throw Error("WBC本戦データが不正です");
      const ref = "edition-" + uuid();
      c.wbc.push({year,ref,wbc:true,rebuilt:true});
      parts.set(ref, await zip({index,clubs}));
      parts.set(ref+"-data", await zip(details));
    }
    return {c,parts};
  }
  const wbcTitle = "WBC · Wade Justice EDITION";
  const specialCaption = (r,c) => r.series === "SPECIAL" ? wbcTitle + " ・ " + r.year : caption(c);

  // A phase row is recorded only when a player actually appears. Rosters alone
  // include unused call-ups and must never be used as the participant list.
  function wbcSheet(w,e,season) {
    const entrants = new Map(), clubs = {}, index = [], details = [];
    const phases = e.phasePlayers || {};
    const played = [...(phases.group || []), ...(phases.knockout || [])];
    if (!played.length && !phases.qualifying && !e.games?.some(g => (g.phase || intlPhase(g.stage || "")) === "qualifying"))
      played.push(...(e.players || []));
    for (const row of played) {
      if (!row.key || !row.stats || !Object.values(row.stats).some(x=>x>0)) continue;
      const q = row.id != null ? row : {...row,id:"AM:"+row.key+":"+row.role+":"+row.name};
      const key = encode([q.key,q.id]);
      if (!entrants.has(key)) entrants.set(key, {...q,stats:stat()});
      const total = entrants.get(key).stats;
      for (const k of Object.keys(total)) total[k] += q.stats[k] || 0;
    }
    let omitted=0, annual=0;
    for (const q of entrants.values()) {
      const code = q.key, roster = e.nationalRosters?.[code] || [];
      const snapshot = roster.find(x => x.id === q.id || (x.id == null && x.name===q.name && x.role===q.role));
      const fallback = !Number.isFinite(snapshot?.ova);
      const p = fallback ? season?.get(q.id) : snapshot;
      if (!Number.isFinite(p?.ova) || !/^[A-Z]{2}$/.test(code) ||
          (fallback && displayName(p.name)!==displayName(q.name))) { omitted++; continue; }
      if (fallback) annual++;
      const country = nationName(code);
      clubs[code] ??= {id:code,flag:code,country,team:country+"代表",
        league:"WBC ・ "+e.year+"年 本戦",district:"",colors:["#06264a","#f4c060"]};
      const amateur = !!(p.amateur || p.supplemental || String(q.id).startsWith("AM:"));
      const photoId = typeof q.id === "number" ? q.id :
        [...String(q.id)].reduce((n,ch)=>Math.imul(n,31)+ch.charCodeAt(0)|0,0);
      const face = p.face ?? photoIndexForWorld(w,{...p,id:photoId,nationality:code});
      index.push([q.id,p.ova,[code],displayName(q.name || p.name)]);
      details.push({origin:p.battleOrigin||p.origin,usage:fallback?undefined:p.usage,field:p.field,age:p.age,role:q.role || p.role,dual:!!(q.dual || p.dual),
        pos:p.pos || (p.role === "P" ? "投手" : "野手"),nat:code,hand:p.hand,
        bat:p.bat,pit:p.pit,stability:p.stability,recovery:p.recovery,amateur,
        face,stats:[q.stats],honors:e.champion===code?["WBC優勝"]:[],
        annual:fallback,old:fallback || (!p.bat && !p.pit)});
    }
    return index.length ? {index,clubs,details,omitted,annual} : null;
  }
  async function archiveWade(m,w,extra,d,only=null) {
    let changed = false;
    for (const c of Object.values(m.series)) {
      if ((only && only!==c) || !isWade(c) || c.world !== String(w.legacyWorldId || w.seed)) continue;
      for (const e of w.intl?.events || []) {
        if (![WBC_NAME,WBC_OLD].includes(e.type) || e.qualifyingFor ||
            e.year < c.start || e.year > c.end || c.wbc?.some(h=>h.year===e.year)) continue;
        let sheet = wbcSheet(w,e);
        if (!sheet || sheet.omitted) {
          const h = c.sheets.find(x=>x.year===e.year && !x.winter);
          const packed = h && (extra.find(([k])=>k===h.ref)?.[1] || await dbRead(d,h.ref));
          if (packed) {
            const {index} = await unpack(packed);
            const data = await unpack(extra.find(([k])=>k===h.ref+"-data")?.[1] || await dbRead(d,h.ref+"-data"));
            const season = new Map(index.map(([id,ova,,name],i)=>[id,{...data[i],name,ova}]));
            sheet = wbcSheet(w,e,season);
          }
        }
        if (!sheet) continue;
        const {index,clubs,details} = sheet, ref = "edition-" + uuid();
        extra.push([ref,await zip({index,clubs})],[ref+"-data",await zip(details)]);
        (c.wbc ??= []).push({year:e.year,ref,wbc:true,omitted:sheet.omitted,annual:sheet.annual});
        changed = true;
      }
    }
    return changed;
  }
  // Old segmented saves keep the complete tournament archive separately from books.
  async function importWade(d,m,manifest) {
    if (!manifest?.fixed?.intlEvents?.length || !Object.values(m.series).some(isWade)) return;
    const w = parse(await dbRead(d,manifest.live.base[0]));
    const stamp = "11:" + manifest.prefix + ":" + manifest.fixed.intlEvents.length;
    const matches = Object.values(m.series).filter(c=>isWade(c) &&
      c.world===String(w.legacyWorldId || w.seed) && c.wbcScan !== stamp);
    if (!matches.length) return;
    w.intl = {events:[]};
    for (const k of manifest.fixed.intlEvents) {
      const raw = await dbRead(d,k);
      if (raw?.includes(WBC_NAME) || raw?.includes(WBC_OLD)) w.intl.events.push(parse(raw));
    }
    const extra = [];
    await archiveWade(m,w,extra,d);
    for (const c of matches) c.wbcScan = stamp;
    await commit(d,m,null,extra);
  }
  // Read only this world's tournament records. Never restore the career or wallet.
  async function readWbcBackup(d,m,c,file) {
    const header = await readBackupHeader(file);
    const readPart = async r => parse(await (await backupUnpack(file.slice(r.offset,r.offset+r.bytes),r)).text());
    const base = header.records.find(r=>r.kind==="base");
    if (!base) throw Error("このファイルにワールドの記録がありません。");
    const w = await readPart(base);
    if (String(w.legacyWorldId || w.seed)!==c.world)
      throw Error("別のワールドです。Wade Justice EDITIONと同じワールドのファイルを選んでください。");
    const candidate = {...c,wbc:[...(c.wbc||[])]};
    const copy = {...m,series:{...m.series,[c.key]:candidate}};
    const extra=[];
    for (const rec of header.records) {
      if (rec.kind!=="intlEvents") continue;
      const e = await readPart(rec);
      if (![WBC_NAME,WBC_OLD].includes(e.type)) continue;
      w.intl={events:[e]};
      await archiveWade(copy,w,extra,d,candidate);
    }
    if (!extra.length) throw Error("追加できる本戦記録がありません。大会終了後のバックアップを選んでください。");
    await commit(d,copy,null,extra);
    m.rev=copy.rev;
    c.wbc=candidate.wbc;
  }
  // Use the saved career's own seasons, never the currently active world.
  async function rebuildWade(d,m,c,b,progress) {
    const extra=[], headers=[];
    const seed=Number(c.world.split("-")[0]);
    for(let year=c.start;year<=c.end;year++){
      if(year%4!==3 || c.wbc?.some(h=>h.year===year)) continue;
      const sources=c.sheets.filter(h=>h.year===year).sort((a,b)=>Number(!!a.winter)-Number(!!b.winter));
      if(!sources.some(h=>!h.winter)) continue;
      progress(year);
      await new Promise(done=>setTimeout(done,20));
      const w=Object.assign(dlwRng(seed^Math.imul(year,5297)),{year,day:90,gameDays:82,user:-1,logs:[],teams:[{id:0,league:0,short:"",roster:[]}]});
      initIntl(w);
      const field=new Set(wbcSeededField(w)), groups=new Map(),seen=new Set();
      for(const h of sources){
        const {index}=await unpack(await dbRead(d,h.ref));
        const data=await unpack(await dbRead(d,h.ref+"-data"));
        index.forEach(([id,ova,,name],i)=>{
          const q=data[i];
          if(id===c.user || seen.has(id) || !field.has(q.nat) || !q.pit || !q.bat || q.age>=48) return;
          seen.add(id);
          const key=q.nat+q.role;
          if(!groups.has(key))groups.set(key,[]);
          groups.get(key).push({id,ova,name,q});
        });
      }
      const actual=b.intl.filter(x=>x.year===year && [WBC_NAME,WBC_OLD].includes(x.type) &&
        ["グループリーグ","決勝トーナメント","大会全体"].includes(x.label));
      const season=b.seasons.find(x=>x.year===year);
      const chosen=[];
      for(const list of groups.values()){
        const {role,nat}=list[0].q;
        const reserved=actual.length && nat===b.nationality && role===b.role ? 1 : 0;
        chosen.push(...list.sort((a,b)=>b.ova-a.ova).slice(0,(role==="P"?14:21)-reserved));
      }
      if(actual.length && season?.ability){
        const q={...season.ability,age:season.age,role:b.role,nat:b.nationality,pos:b.position,face:b.artIndex,id:c.user};
        initStability(q,seed);
        chosen.push({id:c.user,name:c.name,ova:ovr(q),q});
      }
      // Temporary contiguous IDs keep the simulator isolated from real IDs and winter IDs.
      for(const {name,ova,q} of chosen){
        const id=w.players.length,p=makePlayer(w,0,id,q.role,q.pos,0,q.age,ova);
        Object.assign(p,{name,nationality:q.nat,bat:q.bat.slice(),pit:q.pit.slice(),dual:!!q.dual,inj:0,fat:0});
        if(q.hand)p.hand=q.hand;
        if(q.stability!=null)p.stability=q.stability;
        if(q.recovery!=null)p.recovery=q.recovery;
        delete p.repertoire;
        w.players.push(p);
      }
      intlResult(w,WBC_NAME,null,true);
      const e=w.intl.events[0];
      for(const roster of Object.values(e.nationalRosters)){
        for(const p of roster){
          const a=chosen[p.id];
          if(!a){p.id="AM:"+year+":"+p.id;continue;}
          Object.assign(p,{id:a.id,ova:a.ova,face:a.q.face,hand:a.q.hand});
        }
      }
      for(const phase of ["group","knockout"]){
        const rows=e.phasePlayers[phase];
        for(const p of rows) p.id=chosen[p.id]?.id ?? ("AM:"+year+":"+p.id);
        e.phasePlayers[phase]=rows.filter(p=>p.id!==c.user);
      }
      for(const x of actual){
        e.phasePlayers[x.label==="決勝トーナメント"?"knockout":"group"].push({id:c.user,name:c.name,role:b.role,key:b.nationality,stats:x.stats});
      }
      e.champion=null;
      const sheet=wbcSheet(w,e);
      if(!sheet || sheet.omitted || (actual.length && !sheet.index.some(a=>a[0]===c.user))) throw Error(year+"年のWBCパックを読み込めませんでした。");
      const {index,clubs,details}=sheet,ref="edition-"+uuid();
      extra.push([ref,await zip({index,clubs})],[ref+"-data",await zip(details)]);
      headers.push({year,ref,wbc:true,rebuilt:true});
    }
    if(!headers.length)return;
    const wbc=[...(c.wbc||[]),...headers];
    const next={...m,series:{...m.series,[c.key]:{...c,wbc}}};
    await commit(d,next,null,extra);
    c.wbc=wbc;m.rev=next.rev;
  }
  // Old title-screen saves have a lightweight shop catalog but no battle achievements.
  // Read just the player's rows once, without loading the daily game archive.
  async function importAchievements(d,m,manifest) {
    const readPart=async k=>parse(await dbRead(d,k));
    const w=await readPart(manifest.live.base[0]);
    w.players=[];w.awards=[];w.history=[];w.intl={events:[]};
    for(const k of manifest.live.players){
      const p=(await readPart(k)).find(x=>x.id===w.user);
      if(p){w.players[w.user]=p;break}
    }
    if(!w.players[w.user])return;
    for(const k of manifest.live.awards||[])w.awards.push(...(await readPart(k)).filter(x=>x.id===w.user));
    for(const k of manifest.fixed.history||[]){
      const h=await readPart(k);
      if(h.generated)continue;
      sealArchive(h);
      const battleUser=historyPlayer(h,w.user);
      if(battleUser)w.history.push({year:h.year,battleUser});
    }
    for(const k of manifest.fixed.intlEvents||[]){
      const {selected,type,champion,userKey}=await readPart(k);
      w.intl.events.push({selected,type,champion,userKey});
    }
    m.battleUnlock=[...new Set([...(m.battleUnlock||[]),...LegacyBattle.unlock([],w,[])])];
    m.battleStamp="import-"+manifest.prefix;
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
      const savedWbc = m.series[key]?.wbc;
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
        ...(savedWbc ? {wbc:savedWbc} : {}),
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
    if (w && await archiveWade(m,w,extra,d)) changed = true;
    if (window.LegacyBattle && w?.players?.[w.user]) {
      const stamp=[w.legacyWorldId||w.seed,w.user,w.year,w.history?.length,w.awards?.length,w.intl?.events?.length].join("/");
      if(m.battleStamp!==stamp){
        m.battleUnlock=[...new Set([...(m.battleUnlock||[]),...LegacyBattle.unlock([],w,[])])];
        m.battleStamp=stamp;
        changed=true;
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
      Object.values(m.series).flatMap((c) => archiveSheets(c).map((h) => h.ref)),
    );
    for (let o of Object.values(await holdings(d))) refs.add(o.h.ref);
    for (let ref of refs)
      for (let k of [ref, ref + "-data"]) {
        let a = await dbRead(d, k);
        await append("sheet", a.blob ?? new Blob([a.text]), { sheetKey: k, packing: a.codec }, false);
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
    let total = 0, spent = 0;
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
        !Number.isFinite(r.ova) ||
        (r.grade === 4 ? !(r.series==="ORIGINAL" ? Originals.headliner(r.id) : r.id === c.user) : r.grade === 5 ? r.series !== "SPECIAL" : r.grade < rank(r.ova) || r.grade > 3) ||
        !["LIVE", "LEGACY", "SPECIAL","ORIGINAL"].includes(r.series) ||
        (r.series==="ORIGINAL" && (r.career!==Originals.key || !Number.isInteger(r.id) || r.id<0 || r.id>=130 || r.i!==r.id || r.h.ref!==c.sheets[0]?.ref)) ||
        (r.series === "SPECIAL" && ((!isWade(c) && c.key !== sharedKey) || !r.h.wbc ||
          !c.wbc?.some(h => h.year === r.year && h.ref === r.h.ref))) ||
        k !== variantKey(baseKey(c, r), rank(r.ova), r.grade) ||
        !a.parts.has(r.h.ref + "-data")
      )
        throw Error("カード所持情報が不正です");
      total += r.count;
      if(r.duel) spent += LegacyBattle.spent(r);
    }
    if(m.boxTeams && (!Array.isArray(m.boxTeams)||new Set(m.boxTeams).size!==m.boxTeams.length||
       m.boxTeams.some(i=>!Number.isInteger(i)||!Originals.teams[i]))) throw Error("スターターボックスの記録が不正です");
    const b=m.battle,ids=(a,n)=>Array.isArray(a)&&a.every(i=>Number.isInteger(i)&&i>=0&&i<n);
    if(b?.lineups!=null&&(!Array.isArray(b.lineups)||b.lineups.some(p=>
      !p||typeof p.title!=="string"||!p.title.trim()||p.title.length>32||
      !Array.isArray(p.keys)||p.keys.length!==26||p.keys.some(k=>k!==null&&(typeof k!=="string"||!Object.hasOwn(a.owned,k)))||
      !ids(p.order,9)||p.order.length!==9||new Set(p.order).size!==9||
      !ids(p.chosen,30)||p.chosen.length>5||!ids(p.cards,40)||p.cards.length>20||
      ![8,13,14,15,16,17].includes(p.arm))))throw Error("登録オーダーが不正です");
    if (spent!==(m.consumed??0) || !ids(m.battleUnlock||[],40) ||
        (b&&(!ids(b.cards,40)||!ids(b.unlocked,40)||!ids(b.chosen,30)||!ids(b.order,9)||new Set(b.order).size!==9||
          b.order.length!==9||!Array.isArray(b.keys)||b.keys.length!==26||b.keys.some(k=>k!=null&&!Object.hasOwn(a.owned,k))||
          ![b.wins,b.losses,b.ties].every(x=>Number.isSafeInteger(x)&&x>=0))) ||
      !Number.isSafeInteger(m.consumed??0) || (m.consumed??0)<0 || total + (m.consumed??0) !== m.seq ||
      !m.pending?.accessory && m.pending?.cards.some((x) => !Object.hasOwn(a.owned, x.k)) ||
      m.albums.some((x) => x.keys.some((k) => !Object.hasOwn(a.owned, k)))
    )
      throw Error("所持枚数・ファイルが不正です");
    LegacyAccessories.validate(m);
    // Never replay purchases over a divergent or more recent wallet.
    let advance =
      !local.rev ||
      (m.ledger.length > local.ledger.length &&
        local.ledger.every((e, i) => m.ledger[i].id === e.id));
    for (let [key, c] of Object.entries(m.series)) {
      if (key !== "c" + c.id || c.key !== key) throw Error("シリーズID不正");
      for (let h of archiveSheets(c)) {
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
      if (prev && (prev.wbc || c.wbc)) {
        const sources = advance ? [prev,c] : [c,prev];
        const combined = new Map(sources.flatMap(x=>x.wbc || []).map(h=>[h.year,h]));
        merged[key] = {...merged[key],wbc:[...combined.values()]};
      }
    }
    for (let [k, part] of a.parts)
      if (
        /^edition-[a-f0-9-]{36}(-data)?$/.test(k) &&
        !extra.some(([x]) => x === k) &&
        !(await dbRead(d, k))
      )
        extra.push([k, part]);
    let next = { ...(advance ? m : local) };
    next.series = merged;
    next.rev = uuid();
    extra.push([META, encode(next)], [REV, next.rev]);
    if (advance) extra.push([OWN, encode(a.owned)]);
    return { extra, rev: local.rev, kept: !advance };
  }
  // Store one row per player-season plus a separate player-only LR pool.
  // Count the possible finishes without allocating a copy of every card.
  function variantCounts(bins) {
    let eligible = 0;
    return bins.map((b, i) => i >= 4 ? b.length : (eligible += b.length));
  }
  function probabilities(bins) {
    const counts = variantCounts(bins);
    const lr = counts[4] ? rates[4] : 0;
    const special = counts[5] ? .5 : 0;
    const weights = [rates[0] - special, ...rates.slice(1,4)];
    const sum = weights.reduce((n, w, i) => n + (counts[i] ? w : 0), 0);
    return counts.map((count, i) =>
      i === 5 ? special : i === 4 ? lr : count ? (weights[i] * (100 - lr - special)) / sum : 0,
    );
  }
  function draw(bins, odds, random = Math.random) {
    let x = random() * 100;
    for (const grade of [5, 4, 3, 2, 1, 0]) {
      if (!odds[grade] || (x -= odds[grade]) >= 0) continue;
      let band = grade;
      if (grade < 4) {
        const weights = bandWeights[grade];
        const total = weights.reduce((sum, w, i) => sum + (bins[i].length ? w : 0), 0);
        let roll = random() * total;
        for (let i = 0; i < weights.length; i++) {
          if (!bins[i].length) continue;
          band = i;
          if ((roll -= weights[i]) < 0) break;
        }
      }
      const choices = bins[band];
      const row = choices[Math.floor(random() * choices.length)];
      // Never mutate the shared pool when rolling a different finish.
      return { ...row, grade, key: variantKey(row.key, rank(row.ova), grade) };
    }
    throw Error("排出対象がありません");
  }
  // Old base and LR keys must stay byte-identical for album links and serials.
  const variantKey = (base, floor, grade) =>
    !base || grade === floor || grade === 4 ? base : base.slice(0, -1) + "," + grade + "]";
  const baseKey = (c, r) => cardKey(c, r.h, r.id, r.series, r.grade === 4);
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
        for (const grade of [rank(ova), ...((series==="ORIGINAL" ? Originals.headliner(id) : self) ? [4] : []), ...(series === "SPECIAL" ? [5] : [])])
          all.push({
            key: compact ? null : variantKey(cardKey(c,h,id,series,grade===4),rank(ova),grade),
            id,
            name,
            ova,
            teams,
            self,
            i,
            h,
            grade,
            year: h.year,
            series,
            career: c.key,
            world: c.world,
          });
      });
    return all;
  }
  // Older cards can have processing notes embedded in the saved league name.
  const teamField = (r,t,k) => k === "league" && r.series === "SPECIAL"
    ? `WBC ・ ${+r.year}年 本戦` : t[k];
  const matches = (r, k, v) =>
    !v ||
    (k==="defense" ? LegacyBattle.defenseType(r)===v : fields.includes(k) ? r.teams.some((t) => teamField(r,t,k) === v) : String(r[k]) === v);
  function binsFor(rows, k = "", v = "", eligible = null) {
    const bins = grades.map(() => []);
    // Rows are already scoped to one series and career. Only LR bypasses club filters.
    for (const r of rows) {
      if (r.grade === 4 || (eligible ? r.teams.some(t => eligible.has(t)) : matches(r, k, v)))
        bins[r.grade].push(r);
    }
    // A filter with no regular cards must never become an LR-only pack.
    if (!bins.slice(0, 4).some(b => b.length)) bins[4] = [];
    return bins;
  }
  const unpackFrom=async(d,ref)=>unpack(await dbRead(d,ref));
  // A single immutable season for both the gift and the shop.
  const originalSeries=()=>({balanceVersion:3,id:Originals.id,key:Originals.key,world:Originals.id,name:"ORIGINAL",user:-1,
    start:Originals.year,end:Originals.year,sheets:[{ref:"edition-6b87cad7-94dd-4da8-a22f-451496408921",year:Originals.year}]});
  const rosterRows=(c,data)=>pool(c,[[c.sheets[0],data]],"ORIGINAL",new Set()).filter(r=>r.grade!==4);
  function starterRows(c,data,team){
    return rosterRows(c,data).slice(team*26,team*26+26).map(r=>{
      const grade=Originals.star(r.id)?.grade??r.grade;
      return {...r,grade,key:variantKey(r.key,rank(r.ova),grade)};
    });
  }
  function materialize(r,q){
    const s=q.stats[0],lv=q.stats[1]&&!s.pa&&!s.pg&&(q.stats[1].pa||q.stats[1].pg||q.level===1)?1:0;
    const {age,pos,role,dual,face,years,amateur,level}=q;
    return {...r,age,pos,role,dual,face,years,amateur,lv,s:q.stats[lv],level,count:0};
  }
  async function buy(d, m, owned, bins, n, cost, label, pack = {}, gift=null, extra=[]) {
    const series = bins.find(bin => bin.length)?.[0].series;
    if ((series === "SPECIAL" || series === "ORIGINAL") && (pack.kind || pack.team))
      throw Error("このパックは全世界のみ購入できます");
    if (
      m.pending ||
      ![1, 10].includes(n) ||
      (!gift && (!series || !Number.isFinite(cost) || cost !== packPrice(series, pack.kind))) ||
      (gift ? m.boxTeams?.length : m.balance < n * cost)
    )
      throw Error("購入できません");
    const readPart = k=>extra.find(([ref])=>k===ref)?.[1] ?? dbRead(d,k);
    let odds = probabilities(bins),
      cards = [],
      cache = new Map();
    // Decode at most one full season at a time, even when opening 50 cards.
    let picks = gift?.picks ?? Array.from({ length: n * 5 }, () => draw(bins, odds));
    // Avoid materializing a long card number for every unowned season at shop entry.
    for (let r of picks)
      r.key ??= variantKey(baseKey(m.series[r.career], r), rank(r.ova), r.grade);
    for (let ref of new Set(
      picks.filter((r) => !owned[r.key]).map((r) => r.h.ref),
    )) {
      let data = await unpack(await readPart(ref + "-data"));
      for (let r of picks) if (r.h.ref === ref) cache.set(r.key, data[r.i]);
    }
    for (let i = 0; i < picks.length; i++) {
      let r = picks[i],
        k = r.key,
        o = owned[k];
      if (!o) {
        o = owned[k] = materialize(r,cache.get(k));
      }
      cards.push({ k, fresh: !o.count });
      o.count++;
      o.last = ++m.seq;
    }
    const amount = gift ? gift.coins : -cost*n;
    m.balance = Math.round((m.balance + amount) * 1e6) / 1e6;
    m.ledger.push({
      id: uuid(),
      date: Date.now(),
      label: gift ? label : label + " × " + n,
      amount,
    });
    if(typeof LegacyBattle!=="undefined") await LegacyBattle.hydrate(picks.map(r=>owned[r.key]),async ref=>unpack(await readPart(ref)));
    if(gift){
      (m.boxTeams??=[]).push(gift.team);
      LegacyBattle.installStarter(m,picks.map(r=>owned[r.key]),gift.team);
    }
    m.pending = { cards, label, ...pack, purchaseId: m.ledger.at(-1).id };
    await commit(d, m, owned,extra,gift?.signal);
  }

  const fmt = (n) =>
      Number(n).toLocaleString("ja-JP", { maximumFractionDigits: 6 }),
    caption = (c) =>
      c.key === Originals.key ? "ORIGINAL SERIES" : c.key === sharedKey ? wbcTitle : c.book
        ? `LEGACY SERIES | ${displayName(c.name)} EDITION ・${c.start}-${c.end}`
        : `${displayName(c.name)} ｜ 現役 · ${c.start}–`,
    packLabel = (series, c, target) =>
      (series === "ORIGINAL" ? "ORIGINAL SERIES" : series === "SPECIAL" ? wbcTitle : series === "LEGACY" ? caption(c) : "LIVE ・ " + displayName(c.name)) +
      " ・ " + (target || "ワールド"),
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
      defense: "守備タイプ",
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
      "守備タイプ",
    ],
    scores = [
      (r) => r.last,
      (r) => LegacyBattle.cardOVA(r),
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
      (r) => LegacyBattle.defenseOrder(r),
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
      .slice(0, [1, 2, 4, 6, 8, 9][g])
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
  // Physical finishes. The film is a scalar height field sampled once. No player artwork is baked into it.
  const reduceMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  function film() {
    const root = document.documentElement;
    if (root.style.getPropertyValue("--ed-film")) return;
    const canvas = document.createElement("canvas"),
      w = (canvas.width = 360),
      h = (canvas.height = 604),
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const heights = new Float32Array(w * h),
      pixels = ctx.createImageData(w, h);
    let seed = 2027;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    // Triangular folds emerge at the corners of the heat seal and taper into the film.
    for (let k = 0; k < 135; k++) {
      const side = k % 2,
        top = k % 4 < 2,
        start = random() ** 2 * 0.52,
        tilt = random() - 0.41,
        len = 0.03 + random() ** 2 * 0.38,
        strength = (random() - 0.5) * 5;
      for (let j = 0; j < len * h; j++) {
        let v = j / h,
          center = w * (start + v * tilt + 0.01 * Math.sin(19 * v + k)),
          span = 1.3 + v * 46;
        let y = top ? j : h - 1 - j;
        for (
          let x = Math.max(0, Math.floor(center - 3 * span));
          x < Math.min(w, center + 3 * span);
          x++
        ) {
          let u = (x - center) / span;
          heights[y * w + (side ? x : w - 1 - x)] +=
            strength * Math.exp(-u * u) * (1 - v / len) ** 2;
        }
      }
    }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let k = j * w + i,
          x = i / w,
          y = j / h,
          u = Math.min(x, 1 - x),
          v = Math.min(y, 1 - y);
        heights[k] +=
          Math.exp(-u * 19) *
            (2 * Math.sin(157 * x + 6 * y) + 0.6 * Math.cos(522 * x + 18 * y)) +
          0.65 * Math.sin(23 * x + 4 * y) +
          0.22 * Math.cos(x * 52 - y * 12) +
          0.15 * Math.sin(x * 92 + 7 * y) +
          9 * (1 - Math.exp(-v * 24)) * (1 - Math.exp(-u * 19));
      }
    for (let i = 0; i < w * h; i++) {
      let nx = heights[i] - heights[Math.min(i + 1, w * h - 1)],
        ny = heights[i] - heights[Math.min(i + w, w * h - 1)],
        f = nx + ny * 0.6;
      let l =
        120 +
        Math.tanh(f * 4) * 63 +
        96 * Math.exp(-((f - 0.16) ** 2) * 260) -
        56 * Math.exp(-((f + 0.19) ** 2) * 180) +
        (random() - 0.5) * 17;
      pixels.data.set([l, l, l, 255], 4 * i);
    }
    ctx.putImageData(pixels, 0, 0);
    root.style.setProperty(
      "--ed-film",
      "url(" + canvas.toDataURL("image/webp", 0.8) + ")",
    );
  }
  const ball = `<svg viewBox="0 0 100 100" class="ed-ball" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width="1.8"/><g transform="rotate(32 50 50)" stroke="currentColor" fill="none"><path stroke-width="2" d="M21 13Q55 50 21 87M79 13Q45 50 79 87"/>${[
    1, -1,
  ]
    .map((s) =>
      Array.from({ length: 15 }, (_, i) => {
        let y = 17 + (i * 66) / 14,
          x = 50 + s * (12 + 17 * ((y - 50) / 37) ** 2);
        return `<path transform="rotate(${-s * (y - 50) * 1.1} ${x} ${y})" stroke-width="1.45" d="M${x - 4} ${y - 1.6}l4 2 4-2"/>`;
      }).join(""),
    )
    .join("")}</g></svg>`;
  // Line engraving repeats in four quadrants, like a struck die.
  const tooling = `<svg class="ed-tool" viewBox="0 0 590 860" preserveAspectRatio="none" aria-hidden="true">
<g fill="none" stroke="currentColor">
<path d="M10 42L42 10H548L580 42V818L548 850H42L10 818Z" stroke-width="3"/>
<path d="M17 49L49 17H541L573 49V811L541 843H49L17 811Z"/>
${[0, 1, 2, 3]
  .map(
    (
      k,
    ) => `<g transform="translate(${k % 2 ? 590 : 0} ${k > 1 ? 860 : 0}) scale(${k % 2 ? -1 : 1} ${k > 1 ? -1 : 1})">
<path stroke-width="3" d="M6 202L22 148V83L83 22H148L202 6M8 82L82 8"/>
${Array.from({ length: 9 }, (_, i) => `<path d="M${6 + i * 2} ${95 + i * 11}Q${5 + i * 2} ${5 + i * 2} ${95 + i * 11} ${6 + i * 2}"/>`).join("")}
<path fill="currentColor" d="M20 34L34 20L30 30ZM9 233L16 204L23 233L16 257Z"/></g>`,
  )
  .join("")}
</g></svg>`;
  function rustle(amount = 1) {
    if (
      !soundPrefs.enabled ||
      !soundPrefs.effects ||
      !soundPrefs.effectsVolume ||
      !audioCtx ||
      !uiBus ||
      document.hidden
    )
      return;
    let a = audioCtx,
      t = a.currentTime,
      buf = a.createBuffer(1, Math.round(a.sampleRate * 0.31), a.sampleRate),
      samples = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      let x = i / samples.length;
      samples[i] =
        (Math.random() * 2 - 1) *
        (0.35 + 0.65 * Math.sin(x * 56) ** 4) *
        (1 - x);
    }
    let src = a.createBufferSource(),
      f = a.createBiquadFilter(),
      gain = a.createGain();
    src.buffer = buf;
    f.type = "bandpass";
    f.frequency.setValueAtTime(3900, t);
    f.frequency.exponentialRampToValueAtTime(850, t + 0.3);
    gain.gain.value = 0.58 * amount;
    src.connect(f);
    f.connect(gain);
    gain.connect(uiBus);
    src.start();
  }
  function gestures(box) {
    let grip = null,
      moving = null,
      raf = 0,
      rx = 0,
      ry = 0,
      tx = 0,
      ty = 0;
    function light() {
      raf = 0;
      if (!moving?.isConnected) return;
      rx += (tx - rx) * 0.23;
      ry += (ty - ry) * 0.23;
      let ax = (rx * Math.PI) / 180,
        ay = (ry * Math.PI) / 180;
      // Reflect the viewing vector across the rotating surface normal. The lights are fixed in the room.
      let nx = Math.sin(ay) * Math.cos(ax),
        ny = -Math.sin(ax),
        nz = Math.cos(ax) * Math.cos(ay),
        u = 2 * nx * nz,
        v = 2 * ny * nz,
        z = 2 * nz * nz - 1;
      let st = moving.style;
      st.setProperty("--turn", `rotateX(${rx}deg) rotateY(${ry}deg)`);
      st.setProperty("--beam", -29 + 87 * u + 45 * v + "%");
      st.setProperty("--rim", 75 - 71 * u + 65 * v + "%");
      st.setProperty("--angle", 119 + 26 * v - 14 * u + "deg");
      st.setProperty("--gleam", 49 + 55 * u + 29 * v + "%");
      st.setProperty("--spectrum", u * 96 - v * 66 + "deg");
      st.setProperty(
        "--bevel",
        (0.55 + 0.45 * Math.abs(0.81 * z + 0.4 * u - 0.4 * v)).toFixed(3),
      );
      if (Math.abs(tx - rx) + Math.abs(ty - ry) > 0.05)
        raf = requestAnimationFrame(light);
    }
    function aim(card, x, y) {
      if (moving !== card) {
        moving = card;
        rx = ry = 0;
      }
      tx = Math.max(-28, Math.min(28, x));
      ty = Math.max(-36, Math.min(36, y));
      if (!raf) raf = requestAnimationFrame(light);
    }
    function rest() {
      if (moving) aim(moving, 0, 0);
    }
    box.onpointerdown = (e) => {
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        box.hasAttribute("aria-busy") ||
        e.target.closest("[data-act]")
      )
        return;
      let deck = e.target.closest(".ed-stage .or-deck"),
        tear = e.target.closest(".ed-stage .ed-wrap"),
        card = e.target.closest(
          ".ed-view:not(.ed-large) .ed-card,.ed-spot .ed-card",
        ),
        el = deck || tear || card;
      if (!el) return;
      const r = el.getBoundingClientRect();
      grip = {
        el,
        tear, deck,
        id: e.pointerId,
        w: r.width,
        h: r.height,
        x: e.clientX,
        y: e.clientY,
        p: 0,
        side: e.clientX > r.left + r.width * 0.5 ? -1 : 1,
      };
      if (tear) tear.classList.toggle("ed-rtl", grip.side < 0);
      el.setPointerCapture(e.pointerId);
    };
    box.onpointermove = (e) => {
      if (grip && e.pointerId === grip.id) {
        let g = grip,
          dx = e.clientX - g.x,
          dy = e.clientY - g.y;
        if (g.deck) {
          g.p = Math.min(1, Math.max(0, -dy / (g.h * .32)));
          g.el.style.setProperty("--lid", (g.p * 48) + "deg");
        } else if (g.tear) {
          let p = Math.min(1, Math.max(0, (g.side * dx) / (g.w * 0.69)));
          if (p > 0.08 && !g.started) {
            rustle(0.45);
            g.started = true;
          }
          g.p = p;
          g.el.style.setProperty("--split", 100 * p + "%");
          g.el.style.setProperty("--lift", -11 * p * g.side + "deg");
        } else aim(g.el, (-dy / g.h) * 96, (dx / g.w) * 97);
      } else if (e.pointerType === "mouse" && !grip) {
        let area = e.target.closest(".ed-view:not(.ed-large),.ed-spot");
        if (area) {
          let r = area.getBoundingClientRect();
          aim(
            area.querySelector(".ed-card"),
            (0.5 - (e.clientY - r.top) / r.height) * 51,
            ((e.clientX - r.left) / r.width - 0.5) * 64,
          );
        }
      }
    };
    function end(e) {
      if (grip?.id !== e.pointerId) return;
      let g = grip;
      grip = null;
      if (g.deck) {
        if (g.p > .42 && e.type === "pointerup") box.querySelector("[data-act=tear]")?.click();
        else g.el.style.removeProperty("--lid");
      } else if (g.tear) {
        if (g.p > 0.58 && e.type === "pointerup")
          box.querySelector("[data-act=tear]")?.click();
        else {
          g.el.style.removeProperty("--split");
          g.el.style.removeProperty("--lift");
        }
      } else rest();
    }
    box.onpointerup = box.onpointercancel = box.onlostpointercapture = end;
    box.onpointerout = (e) => {
      let a = e.target.closest(".ed-view,.ed-spot");
      if (!grip && a && !a.contains(e.relatedTarget)) rest();
    };
  }

  function insignia(t) {
    return dlEventLogo("WBC","mark") + `<span class="ed-flag" role="img" aria-label="${esc(t.country)}">${flagCode(t.flag)}</span>`;
  }
  // Resolve retired players at render time so existing cards and snapshots stay intact.
  const bookPortraits = new WeakMap();
  function cardPhoto(r,c,full) {
    const star=r.series==="ORIGINAL" && Originals.star(r.id);
    if(star)return Originals.face(star.photo);
    const book = c && r.id === c.user ? bookPortraits.get(c) : null;
    const face = book && (!Number.isInteger(r.face) || r.face === book.original) ? book.photo : r.face;
    if (Number.isInteger(face)) return sprite("faces",face,dlArtPath(face),full);
    if (typeof face === "string" && legacyPhotoData({face}))
      return `<img src="${face}" decoding="async" alt="">`;
    return "";
  }
  function front(r, c, full = false) {
    let t = r.teams.at(-1),
      s = r.s,
      featured = r.series==="ORIGINAL" && Originals.star(r.id),
      stats = (
        r.dual || r.role === "B"
          ? [
              ["AVG", s.ab ? dec(avg(s)) : "—"],
              ["HR", s.hr],
              featured && s.sb>=30 ? ["SB", s.sb] : ["RBI", s.rbi],
              ["OPS", s.pa ? dec(ops(s)) : "—"],
            ]
          : []
      ).concat(
        r.dual || r.role === "P"
          ? [
              ["W", s.w],
              ["ERA", s.outs ? era(s).toFixed(2) : "—"],
              ["K", s.pk],
              featured && s.hld ? ["HLD", s.hld] : featured && s.gs && !r.dual ? ["WHIP", whip(s).toFixed(2)] : ["SV", s.sv],
            ]
          : [],
      );
    return `<div class="ed-card g${+r.grade}" ${style(t)}>
${r.grade >= 2 ? tooling : ""}<div class="ed-print">
 <div class="ed-photo">${cardPhoto(r,c,full)}</div>
 <div class="ed-top"><b>THE LEGACY <i>◆</i> ${esc(r.series)}</b><strong>${grades[r.grade]}</strong></div>
 <div class="ed-year">${+r.year}　${r.series === "SPECIAL" ? "WBC" : r.years ? +r.years + "年目" : "年次不明"}</div>
 ${r.series==="ORIGINAL"&&r.dual
   ? `<div class="ed-ova ed-two-way"><small>打 OVA</small>${LegacyBattle.cardOVA(r)}<small>投 OVA</small>${LegacyBattle.cardOVA(r,true)}</div>`
   : `<div class="ed-ova"><small>OVA</small>${LegacyBattle.cardOVA(r)}</div>`}
 <div class="ed-relief"></div><div class="ed-base"><div class="ed-club">${r.series === "ORIGINAL" ? Originals.badge(t.id) : r.series === "SPECIAL" ? insignia(t) : logos.has(t.logo) ? sprite("logos", logos.get(t.logo), t.logo, full) : emblem(t)}</div>
 <div class="ed-pos">${esc(r.pos)}　·　${r.series === "ORIGINAL" ? (r.dual?"先発":r.id%26>=13?(r.id%26===25?"抑え":r.id%26<18?"先発":"中継ぎ"):"ORIGINAL") : r.series === "SPECIAL" ? (r.amateur ? "アマチュア" : "代表") : r.h.winter ? "WINTER" : r.level == null && !s.pa && !s.pg ? "階級未記録" : tierName(r.lv)}</div>
 <strong style="font-size:${sizeOf(displayName(r.name), 8.6)}cqw">${esc(displayName(r.name))}</strong>
 <div class="ed-team">${esc(t.team)}<br>${esc(teamField(r,t,"league"))}</div>
 <div class="ed-stats">${(r.dual && r.series==="ORIGINAL"?[stats[0],stats[1],stats[4],stats[5]]:stats).map(([n, v]) => `<div><small>${n}</small>${esc(v)}</div>`).join("")}</div>
 <div class="ed-id"><span>${esc(displayName(c.name))} · ${+c.start}</span> #${serial(r)}</div></div></div><div class="ed-coat"></div></div>`;
  }
  function abilityValue(v) {
    return Number.isFinite(v)
      ? `<b class="ed-rating"><i style="color:${dlRankColor(v)}">${grade(v)}</i>${Math.round(v)}</b>`
      : "—";
  }
  function radar(labels, values) {
    // Clockwise from twelve o’clock. Unrecorded ratings leave a gap, never a zero.
    const axes = labels.map((name,i) => {
      const angle = i*Math.PI/3 - Math.PI/2;
      const point = n => [50+23*n*Math.cos(angle),32+23*n*Math.sin(angle)].map(x=>x.toFixed(2)).join(",");
      const v = values[i];
      const vertical = i===0 || i===3;
      const x = 50 + 27*Math.cos(angle);
      const y = (32 + (vertical ? 28.5 : 27)*Math.sin(angle))*100/64;
      const anchor = vertical ? "pole" : i<3 ? "right" : "left";
      return {name,v,point,x,y,anchor,dot:Number.isFinite(v)?point(Math.min(100,Math.max(0,Math.round(v)))/100):null};
    });
    const rings = [1,.8,.6,.4,.2].map(n => `<polygon points="${axes.map(a=>a.point(n)).join(" ")}"/>`).join("");
    const dots = axes.map(a=>a.dot);
    const shape = dots.every(Boolean)
      ? `<polygon points="${dots.join(" ")}" fill="currentColor" fill-opacity=".28"/>`
      : dots.map((d,i)=>d && dots[(i+1)%6] ? `<path d="M${d} L${dots[(i+1)%6]}"/>` : "").join("");
    return `<div class="ed-radar">
      <svg viewBox="0 0 100 64" aria-hidden="true" fill="none">
        <g stroke="#b6dcff" stroke-opacity=".35" stroke-width=".32">${rings}
          <path d="${axes.map(a=>"M50,32 L"+a.point(1)).join(" ")}"/>
        </g>
        <g stroke="currentColor" stroke-width=".8" stroke-linejoin="round">${shape}</g>
        ${dots.filter(Boolean).map(d=>`<circle transform="translate(${d})" r="1.12" fill="#fff" stroke="currentColor" stroke-width=".45"/>`).join("")}
      </svg>
      ${axes.map(({name,v,x,y,anchor})=>`<div class="ed-axis-${anchor}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%">${esc(name)}${abilityValue(v)}</div>`).join("")}
    </div>`;
  }
  function reverse(r, q, c, page) {
    const t = r.teams.at(-1), s = r.s, panels = [], abilities = [];
    if ((r.dual || r.role === "B") && q.bat) abilities.push(["野手能力", BATLAB, q.bat]);
    if ((r.dual || r.role === "P") && q.pit)
      abilities.push(["投手能力", PITLAB, [
        ...q.pit.slice(0,3), q.breaking ?? q.pit[3], q.pit[4], q.stability,
      ]]);
    const intro = r.series==="ORIGINAL" && Originals.star(r.id)?.intro;
    const bio = [
      r.series==="SPECIAL" ? "WBC本戦に出場。" : "",
      s.pg ? s.pg+"登板で"+s.pk+"奪三振。" : "",
      s.pa ? s.pa+"打席で"+s.h+"安打。" : "",
    ].join("");
    const grid = (items) =>
      '<div class="ed-chart">' +
      items.map(([n, v]) => `<span>${esc(n)}<b>${esc(v)}</b></span>`).join("") +
      "</div>";
    function block(title, items, n = 16) {
      for (let i = 0; i < items.length; i += n)
        panels.push([
          title + (items.length > n ? " · " + (1 + i / n) : ""),
          grid(items.slice(i, i + n)),
        ]);
    }
    function notes(title, lines) {
      let text = lines.filter(Boolean).join("　／　");
      if (!text) return;
      let chars = [...text];
      for (let i = 0; i < chars.length; i += 104)
        panels.push([
          title,
          `<div class="ed-notes">${esc(chars.slice(i, i + 104).join(""))}</div>`,
        ]);
    }
    const recovery = Number.isFinite(q.recovery) ? `<div class="ed-recovery">回復力 ${abilityValue(q.recovery)}</div>` : "";
    abilities.forEach(([title,labels,values],i)=>{
      const description = !i && (intro || bio) ? `<div class="ed-bio">${intro ? esc(intro)+"<br>" : ""}${esc(bio)}</div>` : "";
      panels.push([title, (!i ? recovery : "") + description + radar(labels, values)]);
    });
    if (!abilities.length) panels.push(["選手紹介", recovery + `<div class="ed-notes">${esc(bio || "能力記録なし")}</div>`]);
    const repertoire=LegacyBattle.pitchSheets(r,q);
    if(repertoire.length) panels.push(...repertoire);
    else if(q.pitches?.length) notes("球種",q.pitches);
    function line(label, st) {
      for (let [show, n, fields] of [
        [r.role === "B" || r.dual || st.pa, "打撃", FIELDS_B],
        [r.role === "P" || r.dual || st.pg, "投手", FIELDS_P],
      ]) {
        if (show)
          block(
            label + "　" + n,
            fields
              .filter(([, k]) => k !== "war")
              .map(([n, k]) => [n, disp(st, k)]),
          );
      }
    }
    q.stats.forEach((st, i) => line(r.series === "SPECIAL" ? "WBC本戦" : r.h.winter ? "冬季" : tierName(i), st));
    if (q.post) line("冬季プレーオフ", q.post);
    notes("受賞歴", q.honors.length ? q.honors : ["記録なし"]);
    notes(
      "所属履歴",
      r.teams.map((x) => x.team + "（" + teamField(r,x,"league") + "）"),
    );
    q.lines?.forEach((xs, j) =>
      xs.forEach((a, i) =>
        line(j + 1 + " · " + r.teams[j].team + " " + tierName(i), a),
      ),
    );
    if(r.duel && window.LegacyBattle){
      const profile=LegacyBattle.summary(r);
      notes("対戦スキル",profile.skills);
      const section=(name,items)=>items.length?`<h5>${esc(name)}</h5>${grid(items)}`:"";
      const title=profile.type?"守備タイプ　"+profile.type:"投手適性";
      panels.push([title,'<div class="ed-fits">'+section("守備適性",profile.field)+
        (profile.field.length?section("投手適性",profile.pitching):grid(profile.pitching))+'</div>']);
    }
    page = Math.min(page, panels.length - 1);
    let [heading, content] = panels[page];
    return {
      card: `<div class="ed-card ed-back g${r.grade}" ${style(t)}>${tooling}<article class="ed-print">
 <div class="ed-backhead"><small>${r.series==="ORIGINAL"&&r.dual?"":"THE LEGACY / "}${esc(r.series)} · ${+r.year}</small><strong style="font-size:${sizeOf(displayName(r.name), 7, 64)}cqw">${esc(displayName(r.name))}</strong><div>${esc(q.nat ? nationName(q.nat) : "国籍未記録")}　${Number.isFinite(q.age)?q.age+"歳":""}　${esc(r.pos)}　${esc(q.hand || "")}</div><b>OVA ${LegacyBattle.cardOVALabel(r)}</b></div>
 <div class="ed-history">${r.series === "SPECIAL" ? `<div class="ed-back-emblem">${insignia(t)}</div>` : ""}${esc(t.team)}<br>${esc(teamField(r,t,"league"))}</div>
 <section><h4 style="font-size:${sizeOf(heading, 4, 78)}cqw">${esc(heading)}</h4>${content}</section>
 <div class="ed-backfoot"><div>${esc(specialCaption(r,c))}</div><small>${grades[r.grade]}　·　#${serial(r)}</small></div></article></div>`,
      navigation: `<div class="ed-row ed-pages">${btn("sheet", "‹ 前へ", page - 1, !page)}<span>${page + 1} / ${panels.length}</span>${btn("sheet", "次へ ›", page + 1, page === panels.length - 1)}</div>`,
    };
  }
  function sizeOf(name, max, w = 81) {
    let units = 0;
    for (let ch of String(name))
      units +=
        ch.charCodeAt(0) > 255
          ? 1.03
          : /[ilI .]/.test(ch)
            ? 0.34
            : /[MW]/.test(ch)
              ? 0.95
              : 0.68;
    return Math.min(max, w / Math.max(1, units)).toFixed(2);
  }

  function starterBox(t) {
    const hero = Originals.stars.find(r => Math.floor(r.id / 26) === t.id);
    const mark = Originals.badge(t.id);
    return `<div class="or-deck" ${style(t)} aria-hidden="true">
      <div class="or-case">
        <div class="or-shell">
          <div class="or-rear"></div>
          <div class="or-side">${mark}<span>${t.team}</span><b>26</b></div>
          <div class="or-front">${Originals.face(hero.photo)}
            <div class="or-box-title">${mark}<strong>${t.team}</strong>${t.title}<b>STARTER BOX　 ·　26</b></div>
          </div>
          <div class="or-hinge">
            <div class="or-top">${mark}</div>
            <div class="or-lip">THE LEGACY</div><div class="or-corner"></div>
          </div>
        </div>
        <div class="or-stack">
          <div class="or-edges"></div><div class="or-pages"></div>
          ${[-2,2,-1,1,0].map((n,i)=>`<div class="or-sleeve" style="--fan:${n};--z:${10+i}cqw"><b>THE<br>LEGACY</b>${mark}<span>${t.team}</span></div>`).join("")}
        </div>
      </div></div>`;
  }
  function wrapper(series, name, t, k, face, editionName="") {
    const accessory=series==="STADIUM"||series==="GEAR";
    let legacy = series === "LEGACY",
      icon = "◆",
      colors = legacy ? ["#562138", "#f3c47b"] : ["#08435b", "#6ef3df"];
    if(accessory){
      colors=series==="STADIUM"?["#07554e","#99f6cf"]:["#692511","#ffbd74"];
    } else if(series==="ORIGINAL"){
      colors=t?.colors||["#dc590f","#ffe9ae"];
      icon=ball;
    } else if (series === "SPECIAL") {
      colors = ["#073766","#f2ba50"];
      icon = dlEventLogo("WBC","mark");
    } else if (t && k) {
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
    film();
    let seal = `<div class="ed-seal"></div>`;
    return `<div class="ed-wrap ${accessory?"ac-foil "+series:legacy&&face?"ac-portrait":""} ${series === "ORIGINAL" ? "or-pack" : series === "SPECIAL" ? "ed-special" : legacy ? "ed-legacy" : ""}" ${style({ colors })}>
    <div class="ed-pile" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<i style="--i:${i - 2}">${ball}</i>`).join("")}</div>
    <div class="ed-pouch">
    <div class="ed-stripe"></div>
    ${accessory?'<div class="ac-pack-art">'+LegacyAccessories.art(series==="STADIUM")+'</div>':legacy&&face?'<div class="ed-wade-portrait">'+face+'</div>':''}
    ${series === "SPECIAL" ? `<div class="ed-wade-portrait" aria-hidden="true">${sprite("faces",face,dlArtPath(face),false)}</div>` : ""}
    <div class="ed-word">THE<br><b>LEGACY</b></div>
    <div class="ed-orbit"><div class="ed-disc">${icon === "◆" ? ball : icon}</div></div>
    <div class="ed-stamp"><strong>${series === "SPECIAL" ? "WBC" : series}</strong><span>${accessory?"ACCESSORY SERIES":series==="ORIGINAL" && t ? t.team.toUpperCase() : series === "SPECIAL" ? "WADE JUSTICE" : "BASEBALL　 SERIES"}</span></div>
    <b class="ed-pick" style="font-size:${sizeOf(name, 5, 79)}cqw">${esc(name)}</b>
    <div class="ed-first">${accessory?"5 CARDS　✧　THE LEGACY":legacy&&editionName?esc(displayName(editionName))+" EDITION":series==="ORIGINAL" && t ? "26 CARDS　✧　STARTER BOX" : "5 CARDS　✧　FIRST EDITION"}</div>
    ${seal}</div>
    <div class="ed-cap">${seal}</div><div class="ed-cut"></div><div class="ed-flare"></div>
    </div>`;
  }

  function values(all, k) {
    if(k==="defense")return [...FIELD_TYPES].reverse().concat("投手");
    let set = new Set();
    for (let r of all)
      if (fields.includes(k)) {
        for (let t of r.teams) if (teamField(r,t,k)) set.add(teamField(r,t,k));
      } else if (r[k] != null) set.add(String(r[k]));
    return [...set].sort();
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
    let highlightTimer;
    box.onclose = () => {
      clearTimeout(highlightTimer);
      box.remove();
    };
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
      if (saved) await importWade(d,m,manifest);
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
        series = m.pending?.accessory ? "ACCESSORY" : live ? "LIVE" : "ORIGINAL",
        book = "",
        kind = 0,
        val = "",
        path = {},
        packClubs = [],
        packTeam = null,
        page = 0,
        tab = m.pending ? "開封" : "ショップ",
        filters = {},
        query = "",
        sort = 0,
        album = 0,
        batch = null,
        receipt = "",
        reading = false,
        leaf = 0,
        shelfScroll = 0,
        readerAlbum = 0,
        detail = null,
        sheetPage = 0,
        back = false,
        large = false,
        group = "grade",
        focus = "",
        shown = new Set(),
        unsealed = false,
        reveal = "",
        highlights = [],
        featured = new Set(),
        pages = [],
        rows = [],
        bins = [],
        source = "",
        selection = "",
        info = null,
        savedScroll = 0;
      const original=m.series[Originals.key]??originalSeries(),data=Originals.create();
      if(typeof LegacyBattle!=="undefined"){
        // Update the shared sheet and owned variants together, keeping keys, skills and training.
        const updateOriginal=(original.balanceVersion??0)<3;
        const detailRef=original.sheets[0].ref+"-data";
        if(updateOriginal){
          for(const r of all){
            if(r.series!=="ORIGINAL"||!Originals.star(r.id))continue;
            const q=data.details[r.i];
            r.s=q.stats[r.lv];
            if(!r.duel)continue;
            if(r.s.pg)r.duel.usage.counts=q.usage[r.lv].slice();
            if(original.balanceVersion)continue;
            r.duel.bat=q.bat.slice();
            r.duel.pit=q.pit.slice();
            if(r.dual||r.role==="P")delete r.duel.pitches;
          }
          original.balanceVersion=3;
        }
        const migrate=saved?.live&&!m.battleStamp&&manifest?.format===3;
        if(migrate)await importAchievements(d,m,manifest);
        const changed=await LegacyBattle.hydrate(all,ref=>ref===detailRef?data.details:unpackFrom(d,ref),(i,n)=>box.textContent="対戦データを準備中　"+i+" / "+n);
        if(changed||migrate||updateOriginal)await commit(d,m,owned,updateOriginal?[[detailRef,{codec:"raw",text:encode(data.details)}]]:[]);
      }
      for (const b of books) {
        const c = m.series["c"+b.id];
        if (c) bookPortraits.set(c,{original:b.artIndex,photo:legacyPortrait(b)});
      }

      function prepareOriginal(target = m){
        if(target.series[Originals.key])return [];
        const ref=original.sheets[0].ref;
        // These small sheets can be stored directly even where IndexedDB rejects Blobs.
        const raw = value => ({codec:"raw",text:encode(value)});
        const parts=[[ref,raw({index:data.index,clubs:data.clubs})],[ref+"-data",raw(data.details)]];
        target.series[original.key]=original;
        return parts;
      }
      async function opponent(team){
        const players=starterRows(original,data,team).map(r=>materialize(r,data.details[r.i]));
        await LegacyBattle.hydrate(players,k=>k.endsWith("-data")?data.details:data);
        return players;
      }
      let catalogs = Object.values(m.series).filter((c) => c.book),
        wades = catalogs.filter(isWade).sort((a,b)=>(b.wbc?.length||0)-(a.wbc?.length||0)),
        shared = null,
        specialId = m.series[sharedKey] ? sharedKey : wades[0]?.key || sharedKey,
        current = () => series==="ORIGINAL" ? original : series === "SPECIAL"
          ? m.series[specialId] || shared?.c
          : m.series[series === "LIVE" ? live : book],
        file = () => m.albums[album],
        tabs = ["ショップ", "所持カード", "ファイル", "収集率", "履歴", "対戦"],
        careerList = catalogs.map((c) => [c.key, caption(c)]);
      book = careerList[0]?.[0] || "";
      let legacyList=true;
      async function load() {
        if(series==="ACCESSORY"||series==="LEGACY"&&legacyList)return;
        let c = current(),
          key = series + (c?.key || "");
        if (source === key) return;
        pages = [];
        if(series==="ORIGINAL"){
          rows=pool(c,[[c.sheets[0],data]],series,alive,true);
          packClubs=[];path={};kind=0;source=key;return;
        }
        if(series==="SPECIAL" && isWade(c) && c.start===2027 && c.end===2049 && !c.partial && !c.wbc?.length){
          const b=books.find(x=>x.id===c.id);
          if(b?.nationality==="US" && b.role==="P" && [2035,2039,2043].every(y=>b.intl.some(x=>x.year===y && [WBC_NAME,WBC_OLD].includes(x.type) && x.stats.pg))) await rebuildWade(d,m,c,b,year=>{box.innerHTML='<p role="status">WBC ・ '+year+'年</p>';});
        }
        if (series === "SPECIAL" && !c?.wbc?.length) {
          specialId = sharedKey;
          if (!m.series[sharedKey] && !shared) {
            box.innerHTML = '<p role="status">WBCパックを読み込んでいます…</p>';
            shared = await sharedWade();
          }
          c = current();
          key = series + specialId;
        }
        let sources = (series === "SPECIAL" ? c?.wbc : c?.sheets) || [];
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
            series !== "LIVE" ||
            h.year < state.year ||
            (h.year === state.year &&
              (h.winter ? state.winterClosed : state.seasonClosed)),
        );
        for (let i = 0; i < selectedSheets.length; i += 3) {
          pages.push(
            ...(await Promise.all(
              selectedSheets
                .slice(i, i + 3)
                .map(async (h) => [h, await unpack(shared?.parts.get(h.ref) ?? await dbRead(d, h.ref))]),
            )),
          );
        }
        rows = pool(c, pages, series, alive, true);
        // Each snapshot shares its club objects across player rows.
        const clubs = new Set();
        for (const row of rows) for (const club of row.teams) clubs.add(club);
        packClubs = [...clubs];
        path = {};
        pages = [];
        source = key;
      }
      let importMessage="";
      function wbcStatus() {
        const c=current();
        if (!c) return "WBCパックを読み込んでいます…";
        const years=(c.wbc||[]).map(h=>h.year).sort();
        if (years.length) return "本戦 ・ "+years.join(" / ")+"年";
        return '<label class="ed-import">WBC記録を読み込む<input type="file" data-k="wbcFile" accept=".dlbackup" hidden></label>'+esc(importMessage);
      }
      function portrait(c){
        if(!c)return "";
        const face=bookPortraits.get(c)?.photo??all.find(r=>r.career===c.key&&r.id===c.user)?.face;
        return cardPhoto({id:c.user,face},c,false);
      }
      function legacyBars(){
        if(!catalogs.length)return "<p>本の完成後に解放されます。</p>";
        return catalogs.map(c=>btn("edition",
          '<span class="ac-avatar">'+(portrait(c)||ball)+'</span><span><small>LEGACY SERIES　 /　 '+c.start+' – '+c.end+'</small><b>'+esc(displayName(c.name))+' EDITION</b></span><i>›</i>',c.key,false,'ed-world-title ac-bar LEGACY')).join("");
      }
      function packFace(c) {
        if(series==="LEGACY")return portrait(c);
        // Shared Wade Justice edition uses portrait 153 before a book is loaded.
        return books.find(b => b.id === c?.id)?.artIndex ?? 153;
      }
      let menu="";
      const seriesNames=["LIVE","LEGACY","SPECIAL","ORIGINAL","ACCESSORY"];
      function shopNavigation(){
        const extra=tabs.slice(2,5);
        const expanded=menu==="more";
        const more=`<button type="button" class="ed-more${extra.includes(tab)?" on":""}" data-act="toggleMenu" data-v="more" aria-expanded="${expanded}"${expanded?' aria-controls="ed-more-options"':""}>
          ${extra.includes(tab)?tab:"その他"}<svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
        return '<nav class="ed-main-nav">'+[tabs[0],tabs[1],tabs[5]].map(t=>
          btn(t===tabs[5]?"battle":"tab",t,t,false,tab===t||(tab==="ACCESSORY"&&t===tabs[1])?"on":"")).join("")+more+'</nav>'+
          (expanded?'<div id="ed-more-options" class="ed-sub-nav">'+extra.map(t=>btn("tab",t,t,false,tab===t?"on":"")).join("")+'</div>':"");
      }
      function seriesBar(a,option=false){
        const pack=a==="ACCESSORY"?"STADIUM":a;
        const art=wrapper(pack,"WORLD",null,0,a==="SPECIAL"?153:null);
        const selected=series===a;
        const label=option?(selected?"✓":"›"):"切替 ▾";
        return btn(option?"series":"toggleMenu",'<div class="ed-sample" aria-hidden="true">'+art+'</div><span>'+a+' SERIES</span><b>'+label+'</b>',option?a:"series",false,"ed-pack-choice "+a+(option&&selected?" is-current":""));
      }
      function switcher() {
        const editions = wades.map(c => [c.key,caption(c)]);
        if (m.series[sharedKey] || shared) editions.push([sharedKey,"Wade Justice EDITION"]);
        return (
          seriesBar(series) +
          (series==="ACCESSORY" ? "" : series==="ORIGINAL" ? '<div class="or-caption">ORIGINAL SERIES　 ·　 5 TEAMS　 /　 130 PLAYERS</div>' : series === "SPECIAL"
            ? `<div class="ed-world-title">${dlEventLogo("WBC","mark")}<div><small>WORLD BASEBALL CHAMPIONSHIP</small><b>Wade Justice EDITION</b></div></div>
            ${editions.length>1 ? select("wade",editions,specialId) : ""}
            <p>${wbcStatus()}</p>`
            : series === "LIVE"
            ? `<p>${live ? esc(displayName(state.name)) + " ｜ 現役選手の確定年度" : "進行中のキャリアがありません"}</p>`
            : legacyList ? legacyBars() : LegacyAccessories.editionNav(btn,"series","LEGACY","LEGACY",displayName(current().name)+" EDITION","LEGACY  /  "+current().start+" – "+current().end,portrait(current())||ball))
        );
      }
      function packOptions() {
        if (series === "SPECIAL" || series==="ORIGINAL") kind = 0;
        const controls = [];
        let clubs = packClubs;
        const family = (t) => t.winter ? "ウィンターリーグ"
          : t.l === 2 ? "MBL" : t.l === 0 || t.l === 1 ? "JPBL" : "";
        function choose(key, label, read, optional = false) {
          const options = [...new Set(clubs.map(read).filter(Boolean))].sort();
          if (optional && options.length < 2) return;
          if (!options.includes(path[key])) path[key] = options[0] || "";
          const value = path[key];
          clubs = clubs.filter((t) => value && read(t) === value);
          controls.push(`<label>${label}${select("pack-" + key, options.length ? names(options) : [["", "対象なし"]], value)}</label>`);
        }
        if (kind === 1 || kind === 4)
          choose("country", "国", (t) => t.country);
        if (kind === 2) choose("family", "リーグ区分", family);
        if (kind === 3) clubs = clubs.filter((t) => t.district);
        if (kind >= 2)
          choose("league", "リーグ", (t) => t.league, kind === 4 && !clubs.some((t) => t.district));
        if (kind === 3 || (kind === 4 && clubs.some((t) => t.district)))
          choose("district", "地区", (t) => t.district);
        if (kind === 4) choose("team", "球団", (t) => t.team);
        packTeam = kind ? clubs[0] : null;
        val = packTeam?.[fields[kind]] || "";
        // Match all levels on the same club, even for mid-season transfers.
        bins = binsFor(rows, "", "", kind ? new Set(clubs) : null);
        return controls.length ? `<div class="ed-path">${controls.join("")}</div>` : "";
      }
      let choosing=false,preview=0,confirmTeam=null,claimError="";
      async function receiveStarter(t) {
        // Keep the displayed wallet and deck unchanged until the transaction succeeds.
        const next={...m,series:{...m.series},ledger:m.ledger.slice(),boxTeams:[],
          battle:m.battle && parse(encode(m.battle))};
        const picks=starterRows(original,data,t.id), cards={...owned};
        for(const r of picks) if(cards[r.key])cards[r.key]={...cards[r.key]};
        const extra=prepareOriginal(next);
        const controller=new AbortController();
        let timer;
        try {
          await Promise.race([
            buy(d,next,cards,grades.map(()=>[]),1,0,"STARTER BOX ・ "+t.team,
              {pack:"STARTER",kind:0,team:t,boxTeam:t.id},
              {picks,team:t.id,coins:500,signal:controller.signal},extra),
            new Promise((_,reject)=>{timer=setTimeout(()=>{
              controller.abort();
              reject(Error("timeout"));
            },12000)})
          ]);
        } finally { clearTimeout(timer); }
        m=next;owned=cards;all=Object.values(owned);
        accessoryStore=LegacyAccessories.store(m,btn,uuid,wrapper);
      }
      function giftBanner(){
        if(m.boxTeams?.length)return "";
        return btn("boxes",'<span>✦　STARTER BOX</span><b>500 C ＋ 選手26枚　›</b>',"",false,"or-gift");
      }
      function chooseBox(){
        const team=Originals.teams[preview];
        if(confirmTeam===preview){
          const hero=Originals.stars.find(r=>Math.floor(r.id/26)===preview);
          return `<section class="or-picker or-confirm" ${style(team)}>
            <div class="or-bar"><b>STARTER BOX</b><strong>+500 C</strong></div>
            <div class="or-hero">${Originals.face(hero.photo)}<div><h2>${team.team}</h2><strong>${team.title}</strong></div></div>
            <h3>${team.team} を受け取りますか？</h3>
            <p>選手カード26枚と500 Cを受け取ります。<br>選べるのは1チームだけです。</p>
            ${claimError ? '<p role="alert">'+claimError+'</p>' : ""}
            <div class="ed-row">${btn("reselect","選び直す")}${btn("receive","受け取る",preview,false,"on")}</div>
          </section>`;
        }
        const heroes=Originals.stars.filter(r=>Math.floor(r.id/26)===preview);
        const role=r=>r.id===112?"3番 DH・先発":r.id%26<9?(team.order.indexOf(r.id%26)+1)+"番 "+POS[r.id%26]:r.id%26<18?"先発":r.id%26===25?"抑え":"中継ぎ";
        return `<section class="or-picker" ${style(team)}>
         <div class="or-bar">${btn("shopBack","‹ 戻る")}<b>STARTER BOX</b><strong>+500 C</strong></div>
         <div class="or-choices">${Originals.teams.map((t,i)=>btn("preview",Originals.badge(i)+'<span>'+t.team+'</span>',i,false,i===preview?"or-on":"")).join("")}</div>
         <button class="or-hero" data-act="sample" data-v="${heroes[0].id}">${Originals.face(heroes[0].photo)}<div><small>0${preview+1}　/　05</small><h2>${team.team}</h2><strong>${team.title}</strong><p>${team.tag}</p></div></button>
         ${heroes.map(r=>btn("sample",Originals.face(r.photo)+`<span><span class="or-name"><b>${grades[r.grade]}</b> ${r.name} <small>${role(r)}</small></span><span class="or-intro">${r.intro}</span></span><span aria-hidden="true">›</span>`,r.id,false,"or-line")).join("")}
         <p>UR 1　${preview===4?"":"SR 2　"}R 5　N ${preview===4?20:18}　｜　計26枚</p>
         ${btn("claim",team.team+" を受け取る",preview,false,"on")}
        </section>`;
      }
      let accessoryStore=LegacyAccessories.store(m,btn,uuid,wrapper);
      function shop() {
        if(choosing)return chooseBox();
        if(series==="ACCESSORY")return giftBanner()+switcher()+accessoryStore.shop();
        if(series==="LEGACY"&&legacyList)return giftBanner()+switcher();
        const controls = packOptions(),
          odds = probabilities(bins),
          cost = packPrice(series, kind),
          counts = variantCounts(bins),
          size = counts.reduce((n, count) => n + count, 0),
          team = packTeam,
          label = series==="ORIGINAL"?"ALL TEAMS":val || (kind ? "対象なし" : "WORLD");
        if (series==="SPECIAL" && !rows.length) return giftBanner()+switcher();
        return (
          giftBanner()+switcher() +
          (series === "SPECIAL" || series==="ORIGINAL" ? "" : `<div class="ed-row">${select("kind", pair(pick.map((p, i) => p + " · " + fmt(packPrice(series, i)) + " C")), kind)}</div>${controls}`) +
          `
  <section class="ed-store">${wrapper(series, label, team, kind, packFace(current()),current()?.name)}<div><small>5 CARDS / PACK</small><h2>${fmt(cost)} C</h2>
  ${btn("buy", "1パック購入", 1, !size || m.balance < cost, "on")}${btn("buy", "10パック・" + fmt(cost * 10) + " C", 10, !size || m.balance < cost)}
  ${size && m.balance<cost ? `<p>あと${fmt(cost-m.balance)} C で購入できます</p>` : ""}
  <p>${size ? fmt(size) + "種類 ・ " + fmt(new Set(bins.flat().map((r) => r.id)).size) + "人" : "対象の確定年度なし"}</p></div></section>
  <div class="ed-odds" style="grid-template-columns:repeat(${series==="SPECIAL"?6:5},1fr)">${counts.slice(0,series==="SPECIAL"?6:5).map((count, i) => `<span>${grades[i]}<b>${+odds[i].toFixed(4)}%</b>${fmt(count)}種</span>`).join("")}</div>`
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
      // Resume only the highlights actually played in this tab for this purchase.
      const highlightKey = "editions-last-reveal";
      if (m.pending?.purchaseId) {
        try {
          const saved = parse(sessionStorage.getItem(highlightKey));
          if (saved?.id === m.pending.purchaseId) featured = new Set(saved.keys);
        } catch { /* Private browsing can disable session storage. */ }
      }
      function rememberHighlight(key) {
        featured.add(key);
        if (!m.pending.purchaseId) return;
        try {
          sessionStorage.setItem(highlightKey, encode({
            id: m.pending.purchaseId, keys: [...featured],
          }));
        } catch { /* The in-memory set still deduplicates this opening. */ }
      }
      const pendingCard=k=>m.pending?.accessory?LegacyAccessories.item(k):owned[k];
      function skipCommon() {
        unsealed = true;
        const queued = new Set(featured);
        highlights = m.pending.cards.filter(({ k }, i) => {
          if (shown.has(i) || pendingCard(k).grade < 2 || queued.has(k)) return false;
          queued.add(k);
          return true;
        });
        nextHighlight();
      }
      function nextHighlight() {
        clearTimeout(highlightTimer);
        box.scrollTop = 0;
        reveal = highlights[0]?.k || "";
        if (!reveal) {
          shown = new Set(m.pending.cards.map((_, i) => i));
          return;
        }
        rememberHighlight(reveal);
        const grade = pendingCard(reveal).grade;
        chime(grade);
        highlightTimer = setTimeout(() => {
          if (box.open) box.querySelector("[data-act=highlight]")?.click();
        }, reduceMotion() ? 1100 : [0, 0, 1700, 1950, 2300, 2250][grade]);
      }
      function opening() {
        let a = m.pending.cards,
          done = shown.size === a.length;
        let controls = highlights.length
          ? btn("highlight", highlights.length > 1 ? "次の1枚" : "全表示", "", false, "on")
          : done
          ? btn("finish", "コレクションへ", "", false, "on") +
            btn("finish", "開封を完了", "shop")
          : btn("all", "スキップ（SR以上は演出あり）") +
            (unsealed
              ? btn(
                  "flip",
                  "次の1枚",
                  a.findIndex((_, i) => !shown.has(i)),
                  false,
                  "on",
                )
              : "");
        let bar = `<div class="ed-sticky"><div class="ed-row">${controls}</div></div>`;
        const acc=m.pending.accessory,first = pendingCard(a[0].k);
        const starter = Originals.teams[m.pending.boxTeam];
        const label = first.series === "LEGACY"
          ? packLabel(first.series, m.series[first.career], m.pending.pack)
          : m.pending.label;
        let id = `<p>${esc(label)} ・ ${a.length}枚</p>`;
        if (!unsealed)
          return (
            id +
            bar +
            `<div class="ed-stage">
        <div class="ed-prompt">${starter ? "上にスワイプしてふたを開く" : "上端を左右にスワイプして開封"}</div>
        <div class="ed-space">${starter ? starterBox(starter) : acc ? accessoryStore.opening() : wrapper(first.series,m.pending.pack||"WORLD",m.pending.team,m.pending.kind,first.series==="LEGACY"?portrait(m.series[first.career]):packFace(m.series[first.career]),m.series[first.career]?.name)}</div>
        ${btn("tear", starter?"ボックスを開く":"パックを開く", "", false, "on")}</div>`
          );
        let r = reveal && pendingCard(reveal);
        let spot = r
          ? `<div class="ed-spot g${r.grade}">${acc?LegacyAccessories.face(r):front(r, m.series[r.career], true)}<div class="ed-crown">${["NORMAL", "RARE", "SUPER RARE", "ULTRA RARE", "LEGEND RARE", "WBC RARE"][r.grade]}</div></div>`
          : "";
        if (highlights.length) return id + bar + spot;
        return (
          id +
          bar +
          spot +
          `<div class="ed-grid ${done ? "" : "ed-deal"} ${!shown.size ? (a.length === 5 ? "ed-arrive ed-five" : "ed-arrive") : ""}">${a.map(({ k, fresh }, i) => (shown.has(i) ? (acc?accessoryStore.tile(pendingCard(k),fresh?"NEW":"重複"):tile(owned[k], fresh ? "NEW" : "重複")) : btn("flip", `<span style="--delay:${(i % 5) * 75}ms"><b>THE<br>LEGACY</b>${ball}<small>◆</small></span>`, i, false, "ed-down"))).join("")}</div>`
        );
      }

      function startBatch(fromBook) {
        batch = {
          fromBook, target: m.albums.length ? album : -1,
          chosen: new Set(), stored: new Set(), visible: [],
        };
        if (fromBook) {
          clear();
          reading = false;
          tab = tabs[1];
          box.scrollTop = 0;
        }
      }
      function endBatch() {
        if (batch.fromBook) {
          tab = tabs[2];
          reading = true;
          box.scrollTop = 0;
        }
        batch = null;
      }
      function batchBar() {
        const options = pair(m.albums.map((a) => a.name));
        options.push([-1, "＋ 新しいファイル"]);
        return `<div class="ed-bulk">
          <div>${batch.fromBook ? `<strong>${esc(file().name)}</strong>` :
            `<select aria-label="追加先ファイル" data-k="destination">${opts(options, batch.target)}</select>`}
            ${btn("storeMany", "追加", "", true, "on")}</div>
          <div>${btn("pickPage", "ページ全選択")}${btn("unpick", "全解除")}${btn("cancelMany", "キャンセル")}</div>
        </div>`;
      }
      function updateBatch() {
        const {chosen, stored, visible} = batch;
        const pageButton = box.querySelector("[data-act=pickPage]");
        pageButton.disabled = !visible.length;
        pageButton.textContent = visible.length && visible.every(k => chosen.has(k))
          ? "ページ解除" : "ページ全選択";
        const add = box.querySelector("[data-act=storeMany]");
        add.disabled = !chosen.size;
        add.textContent = fmt(chosen.size) + "枚を追加";
        box.querySelector("[data-act=unpick]").disabled = !chosen.size;
        for (const b of box.querySelectorAll("[data-act=pickCard]")) {
          const k = b.dataset.v;
          b.disabled = stored.has(k);
          b.setAttribute("aria-pressed", String(chosen.has(k)));
        }
      }
      function collectionTabs(){
        const accessories=tab==="ACCESSORY";
        const category=(value,label,art,active)=>
          `<button type="button" data-act="acc" data-v="${value}" aria-pressed="${active}"><span aria-hidden="true">${art}</span><b>${label}</b></button>`;
        return '<div class="ed-collection-tabs" role="group" aria-label="カードの種類">'+
          category("players|","選手カード",Originals.face(Originals.stars[0].photo),!accessories)+
          category("own","アクセサリー",LegacyAccessories.art(false),accessories)+'</div>';
      }
      function collection() {
        let result = search(all, filters, query, sort).filter(
            (r) => !focus || encode([r.world, r.id]) === focus,
          ),
          counts = grades.map(() => 0);
        for (let r of all) counts[r.grade] += r.count;
        if (batch) {
          batch.stored = new Set(m.albums[batch.target]?.keys);
          batch.visible = [];
        }
        return `<p>合計 ${fmt(m.seq-(m.consumed||0))}枚　${fmt(all.length)}種　重複 ${fmt(m.seq - (m.consumed||0) - all.length)}枚<br>${counts.map((n, i) => grades[i] + " " + fmt(n)).join("　")}</p>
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
  <div class="ed-row">${select("sort", pair(sorters), sort)}${batch ? "" : btn("selectMany", "複数選択", "", !all.length)}</div>
  ${batch ? batchBar() : ""}
  ${paginate(result, 18, (r) => {
    const type=sorters[sort]===labels.defense||filters.defense?`<div class="ed-type">${esc(LegacyBattle.defenseType(r))}</div>`:"";
    if (!batch) return tile(r, type||(r.last > m.seq - 5 ? "直近" : ""));
    const stored = batch.stored.has(r.key);
    if (!stored) batch.visible.push(r.key);
    return `<div class="ed-tile"><button class="ed-plain ed-pick-card" data-act="pickCard" data-v="${esc(r.key)}" aria-label="${esc(r.name)} ${+r.year}年 ${grades[r.grade]}">
      ${front(r, m.series[r.career])}</button><div>${type}${stored ? "収納済み" : grades[r.grade] + " ・ ×" + r.count}</div></div>`;
  })}`;
      }
      const leather = ["#713043", "#205055", "#254773", "#795335", "#49416d", "#355636"];
      const volume = (i) => String(i + 1).padStart(2, "0");
      const lastLeaf = () => Math.max(0, Math.ceil(file().keys.length / 9) - 1);
      function spine(a, i) {
        const r = owned[a.cover] || owned[a.keys[0]];
        return `<button class="ed-spine" data-act="read" data-v="${i}" style="--hide:${leather[i % leather.length]}" aria-label="${esc(a.name)}　${a.keys.length}枚">
          <small>VOL. ${volume(i)}</small>
          <span class="ed-spine-art">${r ? front(r, m.series[r.career]) : "◆"}</span>
          <strong>${esc(a.name)}</strong><span>${a.keys.length}枚</span>
        </button>`;
      }
      function pockets() {
        const a = file();
        return Array.from({length: 9}, (_, n) => {
          const i = leaf * 9 + n, r = owned[a.keys[i]];
          return `<div class="ed-pocket" data-slot="${i}">${r ?
            `<button class="ed-plain" data-act="detail" data-v="${esc(r.key)}" aria-label="${esc(r.name)} ${r.year}年">${front(r, m.series[r.career])}</button>`
            : `<span>${String(i + 1).padStart(2, "0")}</span>`}</div>`;
        }).join("");
      }
      function navigation() {
        return btn("leaf", "‹ 前へ", -1, !leaf) +
          `<span aria-live="polite">${leaf + 1} / ${lastLeaf() + 1}</span>` +
          btn("leaf", "次へ ›", 1, leaf === lastLeaf());
      }
      function albums() {
        if (!reading) {
          const shelves = [];
          for (let i = 0; i < m.albums.length; i += 5)
            shelves.push(`<div class="ed-shelf">${m.albums.slice(i, i + 5).map((a, n) => spine(a, i + n)).join("")}</div>`);
          return `<div class="ed-library"><div><small>THE LEGACY</small><h2>カードファイル</h2></div>${btn("new", "＋ ファイル作成")}</div>
            <div class="ed-case">${shelves.join("") || '<div class="ed-shelf"><p>最初のファイルを作成して、<br>所持カードからお気に入りを収納しましょう。</p></div>'}</div>`;
        }
        const a = file();
        leaf = Math.min(leaf, lastLeaf());
        return `<div class="ed-bookbar">${btn("shelf", "‹ 本棚")}<div><small>VOL. ${volume(album)}　/　${a.keys.length}枚</small><strong>${esc(a.name)}</strong></div>${btn("rename", "改名")}${btn("selectMany", "＋ 追加")}</div>
          <div class="ed-desk"><div class="ed-binder" style="--hide:${leather[album % leather.length]}">
            <div class="ed-leaf">${pockets()}</div><div class="ed-rings"><i></i><i></i><i></i></div>
          </div></div>
          <div class="ed-pager">${navigation()}</div>
          <div class="ed-tip">${a.keys.length ? "左右にスワイプでページ移動 · 長押しで並べ替え" : "「＋ 追加」からカードをまとめて収納できます"}</div>`;
      }
      function turnLeaf(delta) {
        const sheet = box.querySelector(".ed-leaf");
        if (!sheet || leaf + delta < 0 || leaf + delta > lastLeaf()) return;
        leaf += delta;
        const parent = sheet.parentElement;
        parent.querySelectorAll(".ed-turning, .ed-under").forEach((x) => x.remove());
        const next = sheet.cloneNode(false);
        next.innerHTML = pockets();
        sheet.replaceWith(next);
        box.querySelector(".ed-pager").innerHTML = navigation();
        if (reduceMotion()) return;
        const moving = delta > 0 ? sheet : next;
        if (delta > 0) {
          moving.className = "ed-turning";
          moving.inert = true;
        }
        if (delta < 0) {
          parent.append(sheet);
          sheet.className = "ed-under";
          sheet.inert = true;
        }
        parent.append(moving);
        moving.animate([
          {transform: "rotateY(0deg)", filter: "brightness(1)"},
          {transform: "rotateY(-46deg)", filter: "brightness(1.18)", offset: .55},
          {transform: "rotateY(-91deg)", filter: "brightness(.55)"}
        ], {duration: 350, easing: "ease-in-out", direction: delta > 0 ? "normal" : "reverse"}).onfinish = () => {
          sheet.remove();
        };
      }
      function reorder(from, to) {
        const a = file();
        to = Math.min(to, a.keys.length - 1);
        if (from === to || to < 0 || !a.keys[from]) return;
        run(async () => {
          a.keys.splice(to, 0, a.keys.splice(from, 1)[0]);
          leaf = Math.floor(to / 9);
          await commit(d, m, null);
        });
      }
      function bindReader() {
        const desk = box.querySelector(".ed-desk");
        if (!desk) return;
        let hold, edge, g;
        function track() {
          const {x, y, ghost} = g;
          ghost.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-55%) rotate(4deg)`;
          const rect = desk.querySelector(".ed-binder").getBoundingClientRect();
          const dir = y < rect.top || y > rect.bottom ? 0 :
            x < rect.left + 18 && leaf > 0 ? -1 : x > rect.right - 18 && leaf < lastLeaf() ? 1 : 0;
          if (dir !== g.dir) {
            clearTimeout(edge);
            g.dir = dir;
            if (dir) edge = setTimeout(() => {
              if (!desk.isConnected) return;
              turnLeaf(dir);
              g.dir = 0;
              track();
            }, 660);
          }
          desk.querySelector(".ed-target")?.classList.remove("ed-target");
          const slot = document.elementFromPoint(x, y)?.closest(".ed-pocket");
          g.to = slot && desk.contains(slot) ? +slot.dataset.slot : null;
          if (g.to !== null) slot.classList.add("ed-target");
          desk.querySelector(`[data-slot="${g.from}"]`)?.classList.add("ed-source");
        }
        function lift() {
          if (!g?.button || !desk.isConnected) return;
          const rect = g.button.getBoundingClientRect();
          g.ghost = g.button.firstElementChild.cloneNode(true);
          g.ghost.classList.add("ed-ghost");
          g.ghost.style.width = rect.width + "px";
          box.append(g.ghost);
          track();
        }
        desk.onpointerdown = (e) => {
          if (locked || g || !e.isPrimary || e.button !== 0) return;
          const button = e.target.closest("button");
          g = {id:e.pointerId, x:e.clientX, y:e.clientY, startX:e.clientX, startY:e.clientY,
            mouse:e.pointerType === "mouse", button, from:+button?.parentElement.dataset.slot};
          desk.setPointerCapture(e.pointerId);
          if (button && !g.mouse) hold = setTimeout(lift, 310);
        };
        desk.onpointermove = (e) => {
          if (g?.id !== e.pointerId) return;
          g.x = e.clientX;
          g.y = e.clientY;
          if (g.ghost) return track();
          if (Math.hypot(g.x - g.startX, g.y - g.startY) > 8) {
            clearTimeout(hold);
            g.moved = true;
            if (g.mouse && g.button) lift();
          }
        };
        function release(e) {
          if (g?.id !== e.pointerId) return;
          clearTimeout(hold);
          clearTimeout(edge);
          const old = g;
          g = null;
          old.ghost?.remove();
          desk.querySelector(".ed-target")?.classList.remove("ed-target");
          desk.querySelector(".ed-source")?.classList.remove("ed-source");
          if (e.type !== "pointerup" || !desk.isConnected) return;
          if (old.ghost) {
            if (old.to !== null) reorder(old.from, old.to);
            return;
          }
          const dx = e.clientX - old.startX, dy = e.clientY - old.startY;
          if (Math.abs(dx) > Math.max(34, Math.abs(dy))) turnLeaf(dx < 0 ? 1 : -1);
          else if (!old.moved) old.button?.click();
        }
        desk.onpointerup = desk.onpointercancel = desk.onlostpointercapture = release;
        desk.oncontextmenu = (e) => e.preventDefault();
        desk.ondragstart = (e) => e.preventDefault();
        desk.onkeydown = (e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          const dir = e.key === "ArrowRight" ? 1 : -1;
          const slot = e.target.closest(".ed-pocket");
          if (e.altKey && slot) reorder(+slot.dataset.slot, +slot.dataset.slot + dir);
          else turnLeaf(dir);
        };
      }
      function progress() {
        if(series==="ACCESSORY")return switcher()+accessoryStore.progress();
        if(series==="LEGACY"&&legacyList)return switcher();
        let map = new Map(),
          ended = 0,
          held = 0,
          total = 0,
          available = new Set();
        function tally(k, hits, count) {
          if (!k) return;
          const a = map.get(k) || [0, 0];
          a[0] += hits;
          a[1] += count;
          map.set(k, a);
        }
        for (const r of rows) {
          const base = baseKey(current(), r);
          const last = Math.max(r.grade,3);
          const count = last - r.grade + 1;
          let hits = 0;
          for (let grade = r.grade; grade <= last; grade++) {
            const key = variantKey(base, rank(r.ova), grade);
            const hit = Object.hasOwn(owned, key);
            if (hit) {
              available.add(key);
              hits++;
            }
            if (group === "grade") tally(grades[grade], Number(hit), 1);
          }
          held += hits;
          total += count;
          if (group === "grade") continue;
          const keys = fields.includes(group)
            ? [...new Set(r.teams.map((t) => teamField(r,t,group)))]
            : [group === "player" ? encode([r.id, displayName(r.name)])
              : group === "career" ? caption(current()) : r[group]];
          for (const k of keys) tally(k, hits, count);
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
        if (series==="SPECIAL" && !rows.length) return switcher();
        return (
          switcher() +
          `<h3>${fraction(held, total)}</h3>${series === "LIVE" ? "<p>排出終了・別キャリアの所持カード " + ended + "種は集計外</p>" : ""}` +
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
              `<p>${esc(group === "player" ? parse(k)[1] : k)}　${fraction(a, b)}<progress max="${b}" value="${a}"></progress></p>`,
            "ed-list",
          )
        );
      }

      function cardViewer(r,c,info,back,large,sheetPage,preview) {
        const reverseSide = back ? reverse(r, info, c, sheetPage) : null;
        return `<div class="ed-row">${btn("back", "‹ 戻る")}${btn("reverse", back ? "表面" : "裏面")}${btn("zoom", large ? "縮小" : "拡大")}${preview ? "" : btn("battle","適性", "profile")+btn("fav", r.fav ? "★" : "☆")}</div>
  <div class="ed-space"><div class="ed-view ${large ? "ed-large" : ""}">${reverseSide?.card ?? front(r, c, true)}</div></div>
  ${reverseSide?.navigation ?? ""}`;
      }

      async function battleViewer(r,root,accessory=null) {
        const c=accessory?null:m.series[r.career]||original;
        const data=accessory?null:(await unpackFrom(d,r.h.ref+"-data"))[r.i];
        const scroll=box.scrollTop,cancel=box.oncancel,pane=document.createElement("div");
        pane.className=accessory?"ed-shell ac-inspect":"ed-shell ed-detail";
        let flipped=false,zoomed=false,page=0;
        function paint(){
          pane.innerHTML=accessory
            ? accessoryStore.inspect(accessory,accessory.type?"ギア装着に戻る":"球場選択に戻る","back")
            : cardViewer(r,c,data,flipped,zoomed,page,true);
          box.scrollTop=0;
        }
        paint();
        root.replaceWith(pane);
        box.removeAttribute("aria-busy");
        try {
          await new Promise(resolve=>{
            box.oncancel=e=>{e.preventDefault();resolve()};
            pane.onclick=e=>{
              e.stopPropagation();
              const b=e.target.closest("[data-act]");
              if(!b)return;
              switch(b.dataset.act){
                case "back":resolve();return;
                case "reverse":flipped=!flipped;break;
                case "zoom":zoomed=!zoomed;break;
                case "sheet":page=+b.dataset.v;break;
                default:return;
              }
              paint();
            };
          });
        } finally {
          pane.replaceWith(root);
          box.setAttribute("aria-busy","true");
          box.oncancel=cancel;
          box.scrollTop=scroll;
        }
      }

      function view() {
        let r = detail,
          c = choosing ? original : m.series[r.career],
          a = file(),
          has = a?.keys.includes(r.key);
        const viewer = cardViewer(r,c,info,back,large,sheetPage,choosing);
        if(choosing)return viewer;
        return viewer+`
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
  <p>${esc(specialCaption(r,c))} ｜ 所持 ${r.count}枚</p>`;
      }
      function render() {
        const zoomAccessory=accessoryStore.detail();
        let body = menu==="series" ? btn("toggleMenu","‹ シリーズ選択を閉じる","series",false,"ed-dismiss-series")+'<div class="ed-series-menu">'+seriesNames.map(a=>seriesBar(a,true)).join("")+'</div>' : zoomAccessory || (detail
          ? view()
          : tab === "ACCESSORY" ? accessoryStore.own()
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
                      ));
        const reader = !detail && tab === tabs[2] && reading;
        const refocusMore=!!document.activeElement?.matches?.("#editions .ed-more");
        box.innerHTML = `<div class="ed-shell ${reader ? "ed-reading" : detail ? "ed-detail" : tab === "開封" && !unsealed ? "ed-sealed" : ""}"><header><div class="ed-logo"></div><span>◉ ${fmt(m.balance)} C</span>${btn("close", "タイトルに戻る")}</header>
  ${reader || detail || zoomAccessory || tab === "開封" || choosing ? "" : shopNavigation()}
  ${!detail && !zoomAccessory && !batch && (tab===tabs[1] || tab==="ACCESSORY") ? collectionTabs() : ""}
  ${body}${receipt ? `<div class="ed-receipt" role="status">${esc(receipt)}</div>` : ""}</div>`;
        if(refocusMore)box.querySelector(".ed-more")?.focus({preventScroll:true});
        if (receipt) {
          receipt = "";
          const note = box.querySelector(".ed-receipt");
          setTimeout(() => note?.remove(), 2300);
        }
        if (batch) updateBatch();
        if (reader) bindReader();
        const logo = document.querySelector(".brandCompact > .headerWordmark");
        box.querySelector(".ed-logo").append(logo?.cloneNode(true) || "THE LEGACY");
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
      async function run(fn, turn = false) {
        if (locked) return;
        locked = true;
        box.setAttribute("aria-busy", "true");
        try {
          await fn();
          if (box.open) {
            render();
            if (turn && !reduceMotion())
              box
                .querySelector(".ed-view .ed-card")
                ?.animate(
                  [
                    { transform: "perspective(900px) rotateY(88deg)" },
                    { transform: "perspective(900px) rotateY(0deg)" },
                  ],
                  { duration: 290, easing: "ease-out" },
                );
          }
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
        if (k==="wbcFile") {
          const file=e.target.files?.[0];
          if (!file) return;
          run(async()=>{
            e.target.parentNode.textContent="大会記録を確認中…";
            try {
              await readWbcBackup(d,m,current(),file);
              source=""; kind=0; importMessage="";
              await load();
            } catch(err) { importMessage=err.message; }
          });
          return;
        }
        if (k === "destination" && batch) {
          run(async () => {
            batch.target = +v;
            for (const key of m.albums[batch.target]?.keys || []) batch.chosen.delete(key);
          });
          return;
        }
        run(async () => {
          page = 0;
          if (k === "wade") { importMessage=""; specialId = v; kind = 0; await load(); }
          if (k === "book") {
            book = v;
            kind = 0;
            await load();
          }
          if (k === "kind") {
            kind = +v;
            path = {};
          }
          if (k.startsWith("pack-")) {
            const key = k.slice(5);
            const levels = ["country", "family", "league", "district", "team"];
            for (const child of levels.slice(levels.indexOf(key) + 1)) delete path[child];
            path[key] = v;
          }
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
        if (!b || b.dataset.act==="acc" && b.getAttribute?.("aria-pressed")==="true") return;
        let { act, v } = b.dataset,
          a = file(),
          k = detail?.key;
        if (batch && ["pickCard", "pickPage", "unpick"].includes(act)) {
          if (locked) return;
          const {chosen, visible} = batch;
          if (act === "unpick") chosen.clear();
          else {
            const keys = act === "pickPage" ? visible : [v];
            const removeAll = keys.every(key => chosen.has(key));
            for (const key of keys) {
              if (removeAll) chosen.delete(key);
              else if (visible.includes(key)) chosen.add(key);
            }
          }
          updateBatch();
          return;
        }
        if (act === "leaf") {
          if (!locked) turnLeaf(+v);
          return;
        }
        run(async () => {
          if(act==="toggleMenu"){
            menu=menu===v?"":v;
            box.scrollTop=0;
            return;
          }
          menu="";
          let save = false,
            saveOwned = false;
          switch (act) {
            case "boxes":if(m.boxTeams?.length)return;preview=0;choosing=true;box.scrollTop=0;break;
            case "preview":preview=+v;break;
            case "shopBack":choosing=false;break;
            case "claim":{
              if(!choosing||m.boxTeams?.length||preview!==+v||!Originals.teams[preview])return;
              confirmTeam=preview;claimError="";box.scrollTop=0;break;
            }
            case "reselect":
              confirmTeam=null;claimError="";box.scrollTop=0;break;
            case "receive":{
              if(!choosing||m.boxTeams?.length||m.pending||preview!==+v||confirmTeam!==preview)return;
              b.disabled=true;b.textContent="受け取り中…";
              try {
                await receiveStarter(Originals.teams[preview]);
              } catch (err) {
                console.error(err);
                claimError=err.name==="QuotaExceededError"
                  ? "保存容量が足りません。空き容量を確保してから再度お試しください。"
                  : "受け取りを確認できませんでした。カード画面を開き直してご確認ください。";
                break;
              }
              confirmTeam=null;
              choosing=false;shown.clear();featured.clear();unsealed=false;reveal="";tab="開封";box.scrollTop=0;break;
            }
            case "edition":
              if(!catalogs.some(c=>c.key===v))return;
              book=v;legacyList=false;kind=page=box.scrollTop=0;await load();break;
            case "acc":
              if(m.pending&&(!m.pending.accessory||(!v.startsWith("detail|")&&!v.startsWith("back|"))))return;
              if(v==="own")tab="ACCESSORY";
              if(v==="players|")tab=tabs[1];
              save=accessoryStore.handle(v,box);
              if(save){
                shown.clear();featured.clear();highlights=[];unsealed=false;reveal="";
                tab="開封";box.scrollTop=0;
              }
              break;
            case "battle":
              if(!window.LegacyBattle)throw Error("対戦データを再読み込みしてください");
              await LegacyBattle.open({m,owned,books,world:w,opponent,viewer:battleViewer,front:r=>front(r,m.series[r.career]||original),initial:detail,save:()=>commit(d,m,owned)});
              break;
            case "close":
              box.close();
              return;
            case "selectMany":
              startBatch(reading);
              break;
            case "cancelMany":
              endBatch();
              break;
            case "storeMany": {
              if (!batch?.chosen.size) return;
              let index = batch.target;
              if (index === -1) {
                const name = prompt("新しいファイル名")?.trim();
                if (!name) return;
                index = m.albums.push({name, keys: []}) - 1;
              }
              const dest = m.albums[index];
              const first = dest.keys.length;
              const existing = new Set(dest.keys);
              for (const key of batch.chosen)
                if (owned[key] && !existing.has(key)) dest.keys.push(key);
              album = index;
              if (batch.fromBook) leaf = Math.floor(first / 9);
              receipt = `「${dest.name}」に${dest.keys.length - first}枚追加しました`;
              endBatch();
              save = true;
              break;
            }
            case "read":
              shelfScroll = box.scrollTop;
              album = +v;
              reading = true;
              leaf = box.scrollTop = 0;
              break;
            case "shelf":
              reading = false;
              requestAnimationFrame(() => (box.scrollTop = shelfScroll));
              break;
            case "tab":
              batch = null;
              reading = false;
              box.scrollTop = 0;
              choosing=false;tab = v;
              page = 0;
              if (tab === tabs[3] || tab === tabs[0]) await load();
              break;
            case "series":
              series = v;box.scrollTop=0;
              if(v==="LEGACY")legacyList=true;
              if(v==="ACCESSORY")accessoryStore.handle("editions|",box);
              kind = page = 0;
              await load();
              break;
            case "buy": {
              const cost = packPrice(series, kind);
              if (
                !confirm(
                  series +
                    " " +
                    (series==="ORIGINAL"?"SERIES":val || "ワールド") +
                    " " +
                    v +
                    "パックを " +
                    fmt(cost * v) +
                    " C で購入しますか？",
                )
              )
                return;
              const t = packTeam;
              // Browsing a shared pack must not create a wallet or overwrite a career.
              if (series === "SPECIAL" && shared && specialId === sharedKey) {
                m.series[sharedKey] = shared.c;
                await commit(d,m,null,shared.parts);
                shared = null;
              }
              await buy(
                d,
                m,
                owned,
                bins,
                +v,
                cost,
                packLabel(series, current(), series==="ORIGINAL"?"ALL TEAMS":val),
                { pack: val, kind, team: t },null,series==="ORIGINAL"?prepareOriginal():[],
              );
              all = Object.values(owned);
              shown.clear();
              featured.clear();
              unsealed = false;
              reveal = "";
              tab = "開封";
              box.scrollTop = 0;
              break;
            }
            case "tear": {
              const stage = box.querySelector(".ed-stage");
              if (!stage) return;
              const deck = stage.querySelector(".or-deck");
              stage.classList.add(deck ? "or-opening" : "ed-tear");
              if (deck) chime(0);
              else rustle();
              let skip;
              const fast = new Promise((resolve) => {
                skip = (event) => { event.stopPropagation(); resolve(true); };
              });
              const stop = box.querySelector("[data-act=all]");
              stop.addEventListener("click", skip, { once: true });
              const slide = deck && setTimeout(() => rustle(.35), 560);
              const sound = setTimeout(() => chime(2), deck ? 1220 : 470);
              const skipped = await Promise.race([
                fast,
                new Promise((resolve) =>
                  setTimeout(resolve, reduceMotion() ? 40 : deck ? 1850 : 1370),
                ),
              ]);
              clearTimeout(slide);
              clearTimeout(sound);
              stop.removeEventListener("click", skip);
              unsealed = true;
              if (skipped) skipCommon();
              break;
            }
            case "flip":
              if (!shown.has(+v)) {
                shown.add(+v);
                const key = m.pending.cards[v].k;
                const grade = pendingCard(key).grade;
                reveal = featured.has(key) ? "" : key;
                if (grade >= 2 && reveal) rememberHighlight(key);
                if (reveal) {
                  box.scrollTop = 0;
                  chime(grade);
                }
              }
              break;
            case "all":
              skipCommon();
              break;
            case "highlight":
              highlights.shift();
              nextHighlight();
              break;
            case "finish":
              tab = v ? tabs[0] : m.pending.accessory?"ACCESSORY":tabs[1];
              delete m.pending;
              save = true;
              clear();
              box.scrollTop = 0;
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
            case "sample":
              if(!choosing||!Originals.star(+v)||Math.floor(+v/26)!==preview)return;
              savedScroll=box.scrollTop;
              detail=(await opponent(preview)).find(r=>r.id===+v);
              info=data.details[detail.i];
              sheetPage=box.scrollTop=0;
              back=large=false;
              break;
            case "detail":
              readerAlbum = album;
              savedScroll = box.scrollTop;
              reveal = "";
              box.scrollTop = 0;
              detail = owned[v];
              sheetPage = 0;
              back = large = false;
              info = null;
              break;
            case "sheet":
              sheetPage = +v;
              break;
            case "reverse":
              if (!info)
                info = (await unpack(await dbRead(d, detail.h.ref + "-data")))[
                  detail.i
                ];
              back = !back;
              box.scrollTop = 0;
              break;
            case "zoom":
              large = !large;
              break;
            case "back":
              if (reading) album = readerAlbum;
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
              reading = false;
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
          }
          if (save) await commit(d, m, saveOwned ? owned : null);
        }, act === "reverse");
      };
      gestures(box);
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
    tooling,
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
