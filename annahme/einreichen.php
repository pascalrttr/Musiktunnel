<?php
/* Annahmestelle für die Musikbibliothek. Nimmt Einreichungen vom Formular der Website an und gibt sie nur an den Website-Editor heraus.
   Läuft auf jedem Webspace mit PHP ab 7.4, ohne Datenbank. Nicht von Hand ausfüllen: Der Website-Editor erstellt die fertige Datei
   (Releases, „Annahmestelle einrichten“) und setzt dabei Prüfsumme und Website ein. Das Passwort selbst steht nie in dieser Datei. */
declare(strict_types=1);
const PRUEFSUMME = '{{PRUEFSUMME}}';          // SHA-256 des Schlüssels
const WEBSITE = '{{WEBSITE}}';                // von hier darf das Formular einreichen, z. B. https://musiktunnel.de
const ORDNER = __DIR__ . '/musiktunnel-einreichungen';
const SCHUTZ = "<?php http_response_code(404); exit; ?>\n";   // Jede Datei beginnt damit: Direkt aufgerufen zeigt sie nichts.
const JE_ANSCHLUSS = 10, JE_TAG = 60, OFFEN = 200, TAGE = 90;  // Grenzen gegen Spam. Nach 90 Tagen werden Einreichungen gelöscht.

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');     // schützt nichts und soll es nicht: Lesen geht nur mit dem Schlüssel

function antwort(int $code, array $a): void { http_response_code($code); echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function lesen(string $datei): ?array { $t = @file_get_contents($datei); if ($t === false) return null; $d = json_decode(substr($t, strlen(SCHUTZ)), true); return is_array($d) ? $d : null; }
function schreiben(string $datei, array $d): bool { return file_put_contents($datei, SCHUTZ . json_encode($d, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG), LOCK_EX) !== false; }
/** Einzeiliger Text ohne Steuerzeichen, höchstens $max Zeichen. Gibt null, wenn etwas nicht stimmt. */
function text($v, int $max, bool $pflicht = true): ?string {
  if (!is_string($v) || !preg_match('//u', $v)) return null;
  $v = trim((string) preg_replace('/[\p{C}\s]+/u', ' ', $v));
  if ($v === '' && $pflicht) return null;
  return preg_match('/^.{0,' . $max . '}$/u', $v) ? $v : null;
}
function einreichungen(): array { return glob(ORDNER . '/e-*.php') ?: []; }

$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($methode === 'GET') antwort(200, ['art' => 'musiktunnel-annahme', 'version' => 1]);
if ($methode !== 'POST') antwort(405, ['fehler' => 'methode']);
$roh = (string) file_get_contents('php://input', false, null, 0, 8001);
if (strlen($roh) > 8000) antwort(413, ['fehler' => 'zu gross']);
$d = json_decode($roh, true, 5);
if (!is_array($d)) antwort(400, ['fehler' => 'eingabe']);

if (!is_dir(ORDNER) && !@mkdir(ORDNER, 0700) && !is_dir(ORDNER)) antwort(500, ['fehler' => 'speicher']);
if (!is_file(ORDNER . '/.htaccess')) @file_put_contents(ORDNER . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
foreach (einreichungen() as $f) if (filemtime($f) < time() - TAGE * 86400) @unlink($f);

// Nacheinander, damit sich gleichzeitige Anfragen nicht überschneiden
$sperre = fopen(ORDNER . '/sperre.php', 'c'); if (!$sperre || !flock($sperre, LOCK_EX)) antwort(500, ['fehler' => 'speicher']);
$zaehler = ORDNER . '/zaehler.php'; $z = lesen($zaehler); $heute = gmdate('Y-m-d');
// Der Anschluss wird nur als Prüfsumme mit täglich neuem Zufallswert gezählt, nie als IP-Adresse gespeichert.
if (!$z || ($z['tag'] ?? '') !== $heute) { $z = ['tag' => $heute, 'salz' => bin2hex(random_bytes(16)), 'alle' => 0, 'je' => [], 'falsch' => []]; schreiben($zaehler, $z); }
$wer = substr(hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $z['salz']), 0, 16);

$tu = $d['tu'] ?? '';
if ($tu === 'einreichen') {
  $von = $_SERVER['HTTP_ORIGIN'] ?? '';
  if (!in_array($von, [WEBSITE, str_replace('://', '://www.', WEBSITE)], true)) antwort(403, ['fehler' => 'herkunft']);
  if (($d['webseite'] ?? '') !== '') antwort(200, ['ok' => true]);   // unsichtbares Feld, das nur Programme ausfüllen
  $genres = [];
  foreach (is_array($d['g'] ?? null) ? array_slice(array_values($d['g']), 0, 4) : [] as $g) { $g = text($g, 40); if ($g === null || strpos($g, ',') !== false) antwort(400, ['fehler' => 'g']); $genres[] = $g; }
  $e = ['f' => text($d['f'] ?? null, 1000), 'k' => text($d['k'] ?? null, 200), 't' => text($d['t'] ?? null, 200), 'o' => text($d['o'] ?? null, 100), 'c' => text($d['c'] ?? null, 2)];
  foreach ($e as $k => $v) if ($v === null) antwort(400, ['fehler' => $k]);
  if (!preg_match('~^https?://[^\s<>"\'\\\\]+$~i', $e['f']) || !filter_var((string) parse_url($e['f'], PHP_URL_HOST), FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)) antwort(400, ['fehler' => 'f']);
  if (!preg_match('/^[A-Z]{2}$/', $e['c'])) antwort(400, ['fehler' => 'c']);
  if (count($genres) < 1 || count($genres) > 3) antwort(400, ['fehler' => 'g']);
  if (($d['r'] ?? null) !== true) antwort(400, ['fehler' => 'r']);
  $name = ORDNER . '/e-' . substr(hash_hmac('sha256', $e['f'] . "\n" . mb_strtolower_sicher($e['t']), PRUEFSUMME), 0, 32) . '.php';
  if (is_file($name)) antwort(200, ['ok' => true]);                  // schon eingereicht, nichts überschreiben
  if (($z['je'][$wer] ?? 0) >= JE_ANSCHLUSS || $z['alle'] >= JE_TAG || count(einreichungen()) >= OFFEN) antwort(429, ['fehler' => 'voll']);
  if (!schreiben($name, $e + ['g' => $genres, 'r' => true, 'am' => gmdate('Y-m-d')])) antwort(500, ['fehler' => 'speicher']);
  $z['je'][$wer] = ($z['je'][$wer] ?? 0) + 1; $z['alle']++; schreiben($zaehler, $z);
  antwort(200, ['ok' => true]);
}

// Ab hier nur mit Schlüssel
if ($tu !== 'liste' && $tu !== 'weg') antwort(400, ['fehler' => 'eingabe']);
if (($z['falsch'][$wer] ?? 0) >= 30) antwort(429, ['fehler' => 'schluessel']);
if (!is_string($d['schluessel'] ?? null) || !hash_equals(PRUEFSUMME, hash('sha256', $d['schluessel']))) { $z['falsch'][$wer] = ($z['falsch'][$wer] ?? 0) + 1; schreiben($zaehler, $z); antwort(403, ['fehler' => 'schluessel']); }
if ($tu === 'weg') {
  foreach (is_array($d['ids'] ?? null) ? $d['ids'] : [] as $id) if (is_string($id) && preg_match('/^[0-9a-f]{32}\z/', $id)) @unlink(ORDNER . "/e-$id.php");
}
$liste = [];
foreach (einreichungen() as $f) if ($x = lesen($f)) $liste[] = ['id' => substr(basename($f, '.php'), 2)] + $x;
usort($liste, fn($a, $b) => strcmp($a['am'], $b['am']));
antwort(200, ['ok' => true, 'liste' => $liste]);

function mb_strtolower_sicher(string $s): string { return function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : strtolower($s); }
