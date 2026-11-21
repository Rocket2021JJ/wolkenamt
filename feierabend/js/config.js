// Verbindungs-Einstellungen für Online.
// STUN-Server (gratis, ohne Konto) helfen Browsern, sich direkt zu finden.
// TURN-Server leiten die Daten weiter, wenn ein Netz direkte Verbindungen sperrt (Schule, Firma, manche Router).
// Für TURN braucht es ein Konto (z. B. gratis bei metered.ca). Die Zugangsdaten hier eintragen:
//   { urls: 'turn:standard.relay.metered.ca:80', username: '…', credential: '…' },
//   { urls: 'turn:standard.relay.metered.ca:443?transport=tcp', username: '…', credential: '…' },
export const TURN = [];
export const ICE = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:global.stun.twilio.com:3478' },
  // eingebauter Ausweich-Server von PeerJS (gratis, ohne Garantie)
  { urls: 'turn:eu-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
  { urls: 'turn:us-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
];
export const PEER_OPTS = { config: { iceServers: [...ICE, ...TURN] }, debug: 1 };
