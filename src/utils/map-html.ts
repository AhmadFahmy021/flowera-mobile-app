/**
 * Halaman peta pemilih titik: Leaflet + tile OpenStreetMap.
 *
 * Dipakai dua jalur. Di native, HTML yang sama dimuat sebagai string ke
 * `WebView`. Di web, halaman ini disajikan sebagai dokumen lewat `iframe`
 * `srcdoc`, karena `react-native-webview` hanya menampilkan teks "tidak
 * didukung" di web.
 *
 * Ubin OSM dipakai langsung dari server publiknya: tanpa kunci API, tanpa
 * pendaftaran, dan satu-satunya syaratnya menyebut atribusi OpenStreetMap —
 * itu sebabnya atribusi dipertahankan di peta.
 */

export interface MapPoint {
  latitude: number;
  longitude: number;
}

export interface MapHtmlOptions {
  /** Titik awal peta; `null` memakai posisi pengguna kalau tersedia. */
  center?: MapPoint | null;
  /** Zoom awal Leaflet (1–19); hanya dipakai bila `center` diketahui. */
  zoom?: number;
  /**
   * Teks tombol konfirmasi; `confirmLabel` kosong berarti peta hanya untuk
   * melihat tanpa memilih titik.
   */
  confirmLabel: string;
  /** Teks yang muncul di atas peta. */
  hint?: string;
}

/**
 * Leaflet dan ubinnya dimuat dari CDN publik. Berkas CSS Leaflet wajib ada
 * sebelum marker tampil benar, jadi keduanya dipasang berurutan di `<head>`
 * lewat tag biasa: `defer` pada skrip tidak menjamin urutannya terhadap CSS.
 */
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Batas Indonesia; peta tidak perlu menampilkan belahan dunia lain. */
const INDONESIA_BOUNDS: [number, number][] = [
  [-11.5, 94.5],
  [6.5, 141.5],
];

/** Titik tengah Indonesia, dipakai bila tidak ada posisi sama sekali. */
const FALLBACK_CENTER: MapPoint = { latitude: -2.5, longitude: 118 };
/** Titik itu ada di laut, jadi zoom-nya harus cukup jauh untuk melihat pulau. */
const FALLBACK_ZOOM = 5;

/** Pesan yang dikirim halaman ke aplikasi lewat `postMessage`. */
export type MapMessage =
  | { type: 'ready' }
  | { type: 'pick'; latitude: number; longitude: number }
  | { type: 'confirm'; latitude: number; longitude: number }
  | { type: 'cancel' };

/**
 * Skrip halaman.
 *
 * Semua data dari aplikasi masuk lewat placeholder dan di-`JSON.stringify`,
 * sehingga tidak ada nilai yang bisa menyusup sebagai kode. Marker bisa
 * digeser dan peta bisa diketuk; keduanya mengirim koordinat yang sama
 * bentuknya, jadi aplikasi tidak perlu membedakan sumbernya.
 */
function mapScript(options: MapHtmlOptions): string {
  const center = options.center ?? FALLBACK_CENTER;
  const zoom = options.center ? (options.zoom ?? 16) : FALLBACK_ZOOM;

  return `
(function () {
  var confirmLabel = ${JSON.stringify(options.confirmLabel)};
  var center = [${center.latitude}, ${center.longitude}];
  var bounds = ${JSON.stringify(INDONESIA_BOUNDS)};

  function send(payload) {
    var text = JSON.stringify(payload);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else window.parent.postMessage(text, '*');
  }

  var map = L.map('map', { zoomControl: false, attributionControl: true })
    .setView(center, ${zoom});

  // Di bawah kiri supaya tidak menutupi petunjuk di atas peta.
  L.control.zoom({ position: 'bottomleft' }).addTo(map);

  L.tileLayer(${JSON.stringify(OSM_TILES)}, {
    maxZoom: 19,
    attribution: ${JSON.stringify(OSM_ATTRIBUTION)},
  }).addTo(map);

  map.setMaxBounds(bounds);
  L.rectangle(bounds, { stroke: false, fill: false }).addTo(map);

  // Marker digeser, bukan digambar ulang: posisi marker adalah satu-satunya
  // sumber titik yang dipakai, dan menggambar ulang membuatnya berkedip.
  var marker = L.marker(center, { draggable: true }).addTo(map);

  function report(kind) {
    var position = marker.getLatLng();
    send({ type: kind, latitude: position.lat, longitude: position.lng });
  }

  marker.on('dragend', function () { report('pick'); });

  map.on('click', function (event) {
    marker.setLatLng(event.latlng);
    report('pick');
  });

  var confirm = document.getElementById('confirm');
  if (confirmLabel && confirm) {
    confirm.textContent = confirmLabel;
    confirm.addEventListener('click', function () { report('confirm'); });
  }

  var cancel = document.getElementById('cancel');
  if (cancel) cancel.addEventListener('click', function () { send({ type: 'cancel' }); });

  send({ type: 'ready' });
})();
`;
}

/**
 * Dokumen peta lengkap.
 *
 * `viewport` menyesuaikan tinggi peta dengan tinggi layar perangkat: WebView
 * native tidak memberi tahu ukuran halaman, jadi satuannya `vh` dan Leaflet
 * baru mengukur ulang setelah `invalidateSize`.
 */
export function buildMapHtml(options: MapHtmlOptions): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="${LEAFLET_CSS}" />
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: #fff8f7;
    color: #201a1b;
  }
  #map { position: absolute; inset: 0 0 64px 0; }
  #hint {
    position: absolute;
    top: 10px; left: 10px; right: 10px;
    z-index: 500;
    padding: 8px 12px;
    border-radius: 10px;
    background: rgba(255, 248, 247, 0.94);
    border: 1px solid #d7c1c5;
    font-size: 12px;
    line-height: 1.4;
    display: ${options.hint ? 'block' : 'none'};
  }
  #actions {
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 64px;
    display: flex;
    gap: 8px;
    padding: 10px;
    background: #fff8f7;
    border-top: 1px solid #d7c1c5;
  }
  button {
    flex: 1;
    height: 44px;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    font-family: inherit;
  }
  #cancel { border: 1px solid #8c4a5c; background: transparent; color: #8c4a5c; }
  #confirm { border: 0; background: #8c4a5c; color: #ffffff; display: ${options.confirmLabel ? 'block' : 'none'}; }
  .leaflet-container { background: #efe6e3; }
  .leaflet-control-attribution { font-size: 9px; }
</style>
<script src="${LEAFLET_JS}"></script>
</head>
<body>
<div id="map"></div>
<div id="hint">${options.hint ?? ''}</div>
<div id="actions">
  <button id="cancel" type="button">Tutup</button>
  <button id="confirm" type="button"></button>
</div>
<script>${mapScript(options)}</script>
</body>
</html>`;
}

/** Titik dari {@link MapMessage}; `null` untuk pesan lain atau JSON rusak. */
export function parseMapMessage(raw: unknown): MapMessage | null {
  if (typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<MapMessage> & { type?: string };
    if (parsed.type === 'ready') return { type: 'ready' };
    if (parsed.type === 'cancel') return { type: 'cancel' };
    if (parsed.type === 'pick' || parsed.type === 'confirm') {
      if (typeof parsed.latitude !== 'number' || typeof parsed.longitude !== 'number') return null;
      return { type: parsed.type, latitude: parsed.latitude, longitude: parsed.longitude };
    }
    return null;
  } catch {
    return null;
  }
}
