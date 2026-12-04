// Detector UAX #24 compartido (29 escrituras, primeros 512 caracteres alfabéticos, 0 tabla ISO-639 estática).
export function detectScriptUax24Js(sampleText = "") {
  const counts = {
    Arab: 0, Hebr: 0, Syrc: 0, Thaa: 0, Deva: 0, Beng: 0, Guru: 0, Gujr: 0,
    Orya: 0, Taml: 0, Telu: 0, Knda: 0, Mlym: 0, Sinh: 0, Tibt: 0,
    Mymr: 0, Thai: 0, Laoo: 0, Khmr: 0, Hans: 0, Jpan: 0, Hang: 0,
    Ethi: 0, Tfng: 0, Geor: 0, Armn: 0, Grek: 0, Cyrl: 0, Latn: 0,
  };
  let seen = 0;
  for (const ch of String(sampleText || "")) {
    const cp = ch.codePointAt(0) || 0;
    if (cp <= 0x40 || (cp >= 0x5b && cp <= 0x60) || (cp >= 0x7b && cp <= 0xbf)) continue;
    if ((cp >= 0x0600 && cp <= 0x06ff) || (cp >= 0x0750 && cp <= 0x077f) || (cp >= 0x08a0 && cp <= 0x08ff)) counts.Arab += 1;
    else if (cp >= 0x0590 && cp <= 0x05ff) counts.Hebr += 1;
    else if (cp >= 0x0700 && cp <= 0x074f) counts.Syrc += 1;
    else if (cp >= 0x0780 && cp <= 0x07bf) counts.Thaa += 1;
    else if (cp >= 0x0900 && cp <= 0x097f) counts.Deva += 1;
    else if (cp >= 0x0980 && cp <= 0x09ff) counts.Beng += 1;
    else if (cp >= 0x0a00 && cp <= 0x0a7f) counts.Guru += 1;
    else if (cp >= 0x0a80 && cp <= 0x0aff) counts.Gujr += 1;
    else if (cp >= 0x0b00 && cp <= 0x0b7f) counts.Orya += 1;
    else if (cp >= 0x0b80 && cp <= 0x0bff) counts.Taml += 1;
    else if (cp >= 0x0c00 && cp <= 0x0c7f) counts.Telu += 1;
    else if (cp >= 0x0c80 && cp <= 0x0cff) counts.Knda += 1;
    else if (cp >= 0x0d00 && cp <= 0x0d7f) counts.Mlym += 1;
    else if (cp >= 0x0d80 && cp <= 0x0dff) counts.Sinh += 1;
    else if (cp >= 0x0f00 && cp <= 0x0fff) counts.Tibt += 1;
    else if (cp >= 0x1000 && cp <= 0x109f) counts.Mymr += 1;
    else if (cp >= 0x0e00 && cp <= 0x0e7f) counts.Thai += 1;
    else if (cp >= 0x0e80 && cp <= 0x0eff) counts.Laoo += 1;
    else if (cp >= 0x1780 && cp <= 0x17ff) counts.Khmr += 1;
    else if ((cp >= 0x3040 && cp <= 0x30ff) || (cp >= 0x31f0 && cp <= 0x31ff)) counts.Jpan += 1;
    else if ((cp >= 0xac00 && cp <= 0xd7af) || (cp >= 0x1100 && cp <= 0x11ff)) counts.Hang += 1;
    else if ((cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf)) counts.Hans += 1;
    else if (cp >= 0x1200 && cp <= 0x137f) counts.Ethi += 1;
    else if (cp >= 0x2d30 && cp <= 0x2d7f) counts.Tfng += 1;
    else if (cp >= 0x10a0 && cp <= 0x10ff) counts.Geor += 1;
    else if (cp >= 0x0530 && cp <= 0x058f) counts.Armn += 1;
    else if ((cp >= 0x0370 && cp <= 0x03ff) || (cp >= 0x1f00 && cp <= 0x1fff)) counts.Grek += 1;
    else if (cp >= 0x0400 && cp <= 0x052f) counts.Cyrl += 1;
    else if ((cp >= 0x0041 && cp <= 0x024f) || (cp >= 0x1e00 && cp <= 0x1eff)) counts.Latn += 1;
    seen += 1;
    if (seen >= 512) break;
  }
  if (counts.Jpan > 0) return "Jpan";
  if (counts.Hang > 0) return "Hang";
  let best = "Latn";
  let bestVal = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (v > bestVal) {
      bestVal = v;
      best = k;
    }
  }
  return best;
}
