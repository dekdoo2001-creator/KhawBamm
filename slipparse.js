
/* Thai bank slip text parser — shared by the web app (inlined) and the Node test harness. */
(function (root) {
  "use strict";
  const pad = n => String(n).padStart(2, "0");
  const TH_FULL = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  /* abbreviations written loosely so OCR that drops or adds dots still matches */
  const TH_ABBR = ["ม\\.?\\s?ค", "ก\\.?\\s?พ", "มี\\.?\\s?ค", "เม\\.?\\s?ย", "พ\\.?\\s?ค", "มิ\\.?\\s?ย", "ก\\.?\\s?ค", "ส\\.?\\s?ค", "ก\\.?\\s?ย", "ต\\.?\\s?ค", "พ\\.?\\s?ย", "ธ\\.?\\s?ค"];
  const EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

  const normDigits = s => s.replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 0x0E50));
  /* OCR writes ำ as ํ+า and แ as เ+เ; fold them so keywords match */
  const normThai = s => s.replace(/ํา/g, "ำ").replace(/เเ/g, "แ");
  /* drop stray below/tone marks OCR sprinkles into "พ.ย." etc. (keeps ิ ี which month names need) */
  const skel = s => s.replace(/[ฺุู็-๎]/g, "");
  /* OCR sometimes splits a Thai word ("เลขที่รายก าร"); keyword tests run on a copy without those gaps */
  const tight = s => s.replace(/([\u0E01-\u0E4E])[ \t]+(?=[\u0E01-\u0E4E])/g, "$1");
  const spaced = w => w.split("").join("\\s?");
  function fixOcrDigits(s) {
    for (let k = 0; k < 2; k++) s = s.replace(/(\d)[Oo]/g, "$10").replace(/[Oo](\d)/g, "0$1");
    s = s.replace(/(\d)[ \t]+([,.])[ \t]*(\d)/g, "$1$2$3").replace(/(\d)([,.])[ \t]+(\d{2,3})(?!\d)/g, "$1$2$3");
    /* a ฿ glued to the number is often read as 8 or B: "8155.00" → "฿155.00" (slips print thousands with commas) */
    return s.replace(/(^|[\s:])[8B](\d{3,})(\.\d{2})(?!\d)/gm, (m, a, b, c) => a + "฿" + b + c);
  }
  function yearCE(y) {
    y = Number(y);
    if (y < 100) return y >= 40 ? 2500 + y - 543 : 2000 + y; /* 69 → พ.ศ. 2569 → 2026 */
    if (y > 2400) return y - 543;
    return y;
  }
  function mkDate(d, m, y, today) {
    d = Number(d); m = Number(m); y = yearCE(y);
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100)) return null;
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() !== m - 1) return null;
    const t = today || new Date();
    const diff = (dt - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5;
    if (diff > 1 || diff < -800) return null; /* not in the future, not older than ~2 years */
    return y + "-" + pad(m) + "-" + pad(d);
  }
  function findDate(text0, today) {
    let m; const text = skel(text0);
    for (let i = 0; i < 12; i++) {
      const re = new RegExp("(\\d{1,2})\\s*" + skel(TH_FULL[i]) + "\\s*(\\d{2,4})");
      if ((m = text.match(re))) { const r = mkDate(m[1], i + 1, m[2], today); if (r) return r; }
    }
    for (let i = 0; i < 12; i++) {
      const re = new RegExp("(\\d{1,2})\\s*" + TH_ABBR[i] + "\\.?\\s*(\\d{2,4})");
      if ((m = text.match(re))) { const r = mkDate(m[1], i + 1, m[2], today); if (r) return r; }
    }
    const en1 = /(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s*(\d{2,4})/i;
    if ((m = text.match(en1))) { const r = mkDate(m[1], EN.indexOf(m[2].toLowerCase()) + 1, m[3], today); if (r) return r; }
    const en2 = /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{1,2}),?\s*(\d{4})/i;
    if ((m = text.match(en2))) { const r = mkDate(m[2], EN.indexOf(m[1].toLowerCase()) + 1, m[3], today); if (r) return r; }
    const num = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/g;
    while ((m = num.exec(text))) { const r = mkDate(m[1], m[2], m[3], today); if (r) return r; }
    return null;
  }

  const AMT_KW = /จำนวนเงิน|จำนวน|ยอดเงิน|ยอดชำระ|ยอดโอน|ยอดรวม|ยอดสุทธิ|ราคา|amount|total|paid/i;
  const NOT_AMT = /ค่าธรรมเนียม|fee|คงเหลือ|balance|available|วงเงิน|ใช้ได้|cashback|ส่วนลด|discount|point|คะแนน/i;
  const BAHT = /บาท|฿|thb/i;
  function findAmount(lines) {
    const re = /(?:฿|thb)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?![\d:])/gi;
    let best = null;
    lines.forEach((l, i) => {
      const lt = tight(l), pt = i > 0 ? tight(lines[i - 1]) : "";
      const kw = AMT_KW.test(lt), bad = NOT_AMT.test(lt);
      const prevKw = i > 0 && AMT_KW.test(pt) && !NOT_AMT.test(pt);
      const baht = BAHT.test(lt);
      let m; re.lastIndex = 0;
      while ((m = re.exec(l))) {
        const whole = m[1].replace(/,/g, ""), dec = m[2];
        if (/[xX*]/.test(l.slice(Math.max(0, m.index - 2), m.index))) continue; /* masked account */
        if (l[m.index + m[0].length] === "-" || l[m.index - 1] === "-") continue; /* account / ref like 123-4-56789 */
        if (!dec && whole.length > 7) continue;
        const v = Number(whole + (dec ? "." + (dec.length === 1 ? dec + "0" : dec) : ""));
        if (!(v > 0) || v > 5e6) continue;
        let s = 0;
        if (dec && dec.length === 2) s += 3;
        if (m[1].includes(",")) s += 1;
        if (baht) s += 2;
        if (/฿/.test(m[0])) s += 2;
        if (kw) s += 4;
        if (prevKw) s += (dec || baht) ? 3 : 1;
        if (bad) s -= 12;
        if (!dec && !baht && !kw && !prevKw) s -= 3;
        if (!best || s > best.s || (s === best.s && v > best.v)) best = { v, s };
      }
    });
    return best && best.s >= 3 ? Math.round(best.v * 100) / 100 : null;
  }

  const NAME_PREFIX = /^(นาย|นางสาว|นาง|น\.?\s?ส\.?|ด\.?\s?ช\.?|ด\.?\s?ญ\.?|บจก\.?|บมจ\.?|บริษัท|หจก\.?|ร้าน|คุณ|mr\.?|mrs\.?|ms\.?|miss)\s*/i;
  const TO_WORDS = ["ไปยัง", "ไปที่", "ถึง", "ผู้รับเงิน", "ผู้รับ", "ชำระให้", "จ่ายให้", "โอนให้", "ร้านค้า", "merchant", "to", "payee", "biller"];
  const TO_KW = new RegExp("^(" + TO_WORDS.map(spaced).join("|") + ")(?=[\\s:：.]|$)\\s*[:：.]?\\s*", "i");
  const FROM_KW = new RegExp("^(" + ["จาก", "from", "ผู้โอน", "ผู้ส่ง"].map(spaced).join("|") + ")(?=[\\s:：.]|$)", "i");
  const LABEL = /^(เลขที่|รหัส|หมายเลข|จำนวน|ยอด|ค่าธรรมเนียม|วันที|เวลา|บันทึก|ข้อความ|หมายเหตุ|amount|fee|date|ref|transaction|memo|note|พร้อมเพย์|promptpay|ธ\.|ธนาคาร|bank|โอนเงิน|ชำระเงิน|จ่ายเงิน|สำเร็จ|transfer|payment)/i;
  function cleanName(s) {
    return s.replace(/\b[xX*]{2,}[\dxX*\-]*/g, "").replace(/\d{3}-\d-\d{5}-\d|\d{3}-\d{3}-\d{4}|[\d\-]{8,}/g, "")
      .replace(/(ธนาคาร|bank|กสิกรไทย|ไทยพาณิชย์|กรุงไทย|กรุงเทพ|กรุงศรี|ทหารไทยธนชาต|ออมสิน|ttb|kbank|scb|ktb|bbl|bay|gsb|พร้อมเพย์|promptpay|บัญชี|เลขที่บัญชี|account).*$/i, "")
      .replace(/\(ประเทศไทย\)|\(มหาชน\)|จำกัด|co\.?,?\s*ltd\.?|limited/gi, "")
      .replace(/[|:：]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  }
  const isLabel = l => { const t = tight(l); return LABEL.test(t) || LABEL.test(skel(t)); };
  function looksName(s) {
    if (!s || s.length < 3 || /\d{5,}/.test(s) || isLabel(s)) return false;
    if (!/[\u0E01-\u0E2E\u0E30-\u0E39\u0E40-\u0E4C]{3}|[A-Za-z]{3}/.test(s)) return false;
    const toks = s.split(' '); const shortT = toks.filter(t => t.length < 2).length;
    return shortT / toks.length <= 0.34; /* OCR noise looks like 'wv เ a J' */
  }
  function findRecipient(lines) {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(TO_KW);
      if (!m) continue;
      const rest = cleanName(lines[i].slice(m[0].length));
      if (looksName(rest)) return rest;
      for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) { if (isLabel(lines[j])) continue; const c = cleanName(lines[j]); if (looksName(c)) return c; }
    }
    /* no "to" label: the sender block (first personal-name line) comes first, the payee is the next name-like line */
    const s = lines.findIndex(l => NAME_PREFIX.test(l) || FROM_KW.test(l));
    if (s >= 0) {
      for (let j = s + 1; j < lines.length; j++) {
        const l = lines[j];
        if (isLabel(l) || /[xX*]{2,}|\d{3}-\d|^[\d\s.,:\-]+$|^.{0,2}$/.test(l)) continue;
        const c = cleanName(l);
        if (looksName(c)) return c;
      }
    }
    return "";
  }
  function findMemo(lines) {
    for (let i = 0; i < lines.length; i++) {
      const m = tight(lines[i]).match(/(บันทึกช่วยจำ|ข้อความ|หมายเหตุ|memo|note)\s*[:：]?\s*(.*)$/i);
      if (m) { const v = m[2].trim() || (lines[i + 1] || "").trim(); if (v && !/^\d+$/.test(v)) return v.slice(0, 60); }
    }
    return "";
  }
  function findRef(lines) {
    const re = /(เลขที่รายการ|รหัสอ้างอิง|หมายเลขอ้างอิง|เลขอ้างอิง|เลขที่อ้างอิง|transaction\s*(?:id|no\.?)|ref(?:erence)?\.?\s*(?:no\.?|id)?)\s*[:：.]?\s*([A-Za-z0-9]{8,})?/i;
    for (let i = 0; i < lines.length; i++) {
      const m = tight(lines[i]).match(re);
      if (!m) continue;
      if (m[2]) return m[2].slice(0, 40);
      const nx = (lines[i + 1] || "").replace(/\s+/g, "").match(/^[A-Za-z0-9]{8,}/);
      if (nx) return nx[0].slice(0, 40);
    }
    return "";
  }
  function parseSlip(raw, today) {
    const text = normThai(fixOcrDigits(normDigits(String(raw || "")))).replace(/\r/g, "");
    const lines = text.split("\n").map(l => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean);
    const incoming = /(ได้รับเงิน|รับเงินสำเร็จ|เงินเข้า|received|you received)/i.test(text) && !/(โอนเงินสำเร็จ|ชำระเงินสำเร็จ|จ่ายเงินสำเร็จ)/.test(text);
    return { amount: findAmount(lines), date: findDate(text, today), to: findRecipient(lines), memo: findMemo(lines), ref: findRef(lines), type: incoming ? "income" : "expense", lines };
  }
  /* category guess: learned history first, then keyword hints */
  const CAT_KW = [
    ["loan", /กยศ|กองทุนเงินให้กู้ยืม/i],
    ["car", /ลีสซิ่ง|leasing|ผ่อนรถ|ไฮเวย์|auto ?loan|ttb ?drive|krungsri ?auto|tisco/i],
    ["food", /ข้าว|อาหาร|ก๋วยเตี๋ยว|กาแฟ|coffee|cafe|คาเฟ่|ชานม|ส้มตำ|หมูกระทะ|ชาบู|สุกี้|bakery|เบเกอรี่|ขนม|kitchen|restaurant|lineman|grab ?food|foodpanda|robinhood|starbucks|amazon|kfc|mcdonald|bonchon|swensen/i],
    ["personal", /watsons|boots|eve ?and ?boy|beautrium|sephora|konvy|skin|เครื่องสำอาง|salon|ซาลอน|ทำผม|ทำเล็บ|nail/i],
    ["home", /lotus|โลตัส|big ?c|บิ๊กซี|makro|แม็คโคร|tops|villa|ไทวัสดุ|homepro|โฮมโปร|ikea|ค่าน้ำ|ค่าไฟ|การไฟฟ้า|การประปา|ais|true ?move|dtac|3bb|internet|อินเทอร์เน็ต/i],
    ["health", /โรงพยาบาล|hospital|คลินิก|clinic|ร้านยา|pharmacy|ทันตกรรม|dental/i],
    ["social", /major|sf ?cinema|netflix|spotify|youtube|ดูหนัง|karaoke|คาราโอเกะ|เลี้ยง/i],
    ["travel", /agoda|booking|airasia|nok ?air|thai ?airways|การบินไทย|โรงแรม|hotel|airbnb|ทัวร์/i],
    ["misc", /7-?eleven|เซเว่น|family ?mart|lawson|cj ?express|shopee|lazada|grab|แกร็บ|bolt|bts|mrt|ปตท|ptt|shell|บางจาก|caltex|esso|น้ำมัน|ทางด่วน|taxi|แท็กซี่|วินมอ/i]
  ];
  const normName = s => String(s || "").toLowerCase().replace(NAME_PREFIX, "").replace(/[\s.\-_,()]/g, "");
  function guessCategory(name, memo, history, catIds) {
    const key = normName(name);
    if (key.length >= 3 && history) {
      for (const t of history) { /* newest first */
        const n = normName(t.note);
        if (n.length >= 3 && (n.startsWith(key) || key.startsWith(n))) { if (catIds.includes(t.cat)) return { id: t.cat, why: "history" }; }
      }
    }
    const hay = (name || "") + " " + (memo || "");
    for (const [id, re] of CAT_KW) if (re.test(hay) && catIds.includes(id)) return { id, why: "keyword" };
    return null;
  }
  const api = { parseSlip, guessCategory, findDate, findAmount, yearCE, normName };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SlipParse = api;
})(this);

