<?php
/* Absprache für die beiden Editoren: merkt sich, wer gerade am Website-Editor oder am App-Editor arbeitet.
   Liegt neben einreichen.php auf dem Webspace und nutzt denselben Zugang. PHP ab 7.4, ohne Datenbank.
   Nicht von Hand ausfüllen: Der Editor erstellt die fertige Datei. Der Zugang selbst steht nie darin, nur seine Prüfsumme. */
declare(strict_types=1);
const PRUEFSUMME = '{{PRUEFSUMME}}';
const ORDNER = __DIR__ . '/musiktunnel-absprache';
const SCHUTZ = "<?php http_response_code(404); exit; ?>\n";
const FRIST = ['offen' => 1800, 'gespeichert' => 86400];   // So viele Sekunden nach dem letzten Lebenszeichen wird von selbst frei.

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');     // schützt nichts und soll es nicht: Ohne Zugang gibt es keine Auskunft

function antwort(int $code, array $a): void { http_response_code($code); echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }

$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($methode === 'GET') antwort(200, ['art' => 'musiktunnel-absprache', 'version' => 1]);
if ($methode !== 'POST') antwort(405, ['fehler' => 'methode']);
$d = json_decode((string) file_get_contents('php://input', false, null, 0, 2001), true, 3);
if (!is_array($d) || !is_string($d['schluessel'] ?? null)) antwort(400, ['fehler' => 'eingabe']);
if (!hash_equals(PRUEFSUMME, hash('sha256', $d['schluessel']))) antwort(403, ['fehler' => 'schluessel']);

$tu = $d['tu'] ?? ''; $wo = $d['wo'] ?? ''; $id = $d['id'] ?? '';
if (!in_array($tu, ['stand', 'halten', 'frei'], true) || !in_array($wo, ['website', 'app'], true) || !is_string($id) || !preg_match('/^[0-9a-f]{32}\z/', $id)) antwort(400, ['fehler' => 'eingabe']);

if (!is_dir(ORDNER) && !@mkdir(ORDNER, 0700) && !is_dir(ORDNER)) antwort(500, ['fehler' => 'speicher']);
if (!is_file(ORDNER . '/.htaccess')) @file_put_contents(ORDNER . '/.htaccess', "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");

// Lesen und Schreiben am Stück, damit nie zwei Leute gleichzeitig dieselbe Stelle bekommen
$f = fopen(ORDNER . '/stand.php', 'c+'); if (!$f || !flock($f, LOCK_EX)) antwort(500, ['fehler' => 'speicher']);
$alle = json_decode(substr((string) stream_get_contents($f), strlen(SCHUTZ)), true); if (!is_array($alle)) $alle = [];
$jetzt = time();
$b = $alle[$wo] ?? null; if ($b && $b['zuletzt'] + FRIST[$b['zustand']] < $jetzt) $b = null;
$mein = $b && $b['id'] === $id;

if ($tu === 'halten') {
  // Übernehmen geht nur mit der Nummer der Belegung, die man gesehen hat. So verdrängt niemand aus Versehen eine neuere.
  if ($b && !$mein && ($d['statt'] ?? null) !== $b['nr']) antwort(200, ['ok' => false, 'belegung' => zeige($b, false, $jetzt)]);
  $wer = is_string($d['wer'] ?? null) ? trim((string) preg_replace('/[\p{C}\s]+/u', ' ', $d['wer'])) : '';
  $zustand = $d['zustand'] ?? ''; $stand = $d['stand'] ?? '';
  if (!preg_match('/^.{1,30}\z/u', $wer) || !isset(FRIST[$zustand]) || !is_string($stand) || !preg_match('/^([0-9a-f]{40})?\z/', $stand)) antwort(400, ['fehler' => 'eingabe']);
  $b = ['id' => $id, 'nr' => $mein ? $b['nr'] : bin2hex(random_bytes(8)), 'wer' => $wer, 'seit' => $mein ? $b['seit'] : $jetzt, 'zuletzt' => $jetzt, 'zustand' => $zustand, 'stand' => $stand]; $mein = true;
} elseif ($tu === 'frei' && $mein) { $b = null; $mein = false; }

if ($tu !== 'stand') {
  if ($b) $alle[$wo] = $b; elseif ($tu === 'frei') unset($alle[$wo]);
  $t = SCHUTZ . json_encode($alle, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG);
  if (!rewind($f) || !ftruncate($f, 0) || fwrite($f, $t) !== strlen($t) || !fflush($f)) antwort(500, ['fehler' => 'speicher']);
}
antwort(200, ['ok' => true, 'belegung' => $b ? zeige($b, $mein, $jetzt) : null]);

/** Alter in Sekunden statt Uhrzeit, damit falsch gestellte Uhren nicht stören. */
function zeige(array $b, bool $mein, int $jetzt): array { return ['nr' => $b['nr'], 'wer' => $b['wer'], 'mein' => $mein, 'zustand' => $b['zustand'], 'stand' => $b['stand'], 'seit' => $jetzt - $b['seit'], 'zuletzt' => $jetzt - $b['zuletzt']]; }
