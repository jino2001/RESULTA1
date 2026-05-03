// src/utils/geoFont.js
import { NotoSansGeorgian } from "./NotoSansGeorgianBase64";

export function registerGeoFont(doc) {
  doc.addFileToVFS("geo.ttf", NotoSansGeorgian);
  doc.addFont("geo.ttf", "NotoGeo", "normal");
}
