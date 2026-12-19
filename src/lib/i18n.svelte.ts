import type { AvatarStyle } from './avatars.ts';
import type { ErrorCode, Language, Mark } from './types.ts';

const browser: boolean = typeof window !== 'undefined';
const KEY: string = 'friendle:lang';

const EN = {
	tagline: 'Guess the same word as your friends, and watch their boards fill up live.',
	yourName: 'Your name',
	namePlaceholder: 'e.g. Sam',
	nameMissing: 'Enter a name so your friends know who you are.',
	wordLanguage: 'Word language',
	createRoom: 'Create Room',
	roomCode: 'Room code',
	join: 'Join',
	codeMissing: 'Enter the 4-letter room code.',
	codeLength: 'Room codes have 4 letters.',

	shuffle: 'Shuffle',
	style: 'Style',
	background: 'Background',
	color: 'Color {n} of {total}',

	room: 'Room',
	copyInvite: 'Copy invite link',
	copyLink: 'Copy Link',
	linkCopied: 'Link Copied',
	copyFailed: 'Couldn’t Copy',
	leaveRoom: 'Leave Room',
	leave: 'Leave',
	joinRoomTitle: 'Join Room {code}',
	joinRoom: 'Join Room',
	cantJoin: 'Can’t Join {code}',
	backToStart: 'Back to Start',
	connecting: 'Connecting…',

	players: 'Players',
	host: 'Host',
	you: 'You',
	shareCode: 'Share the room code so friends can join.',
	gameSettings: 'Game Settings',
	rounds: 'Rounds',
	fewerRounds: 'Fewer rounds',
	moreRounds: 'More rounds',
	language: 'Language',
	startGame: 'Start Game',
	waitStart: 'Waiting for the host to start.',

	roundOf: 'Round {round} of {total}',
	solvedWait: 'You got it! Waiting for the others…',
	failedWait: 'Out of guesses. Waiting for the others…',
	wordWas: 'The word was',
	leaderboard: 'Leaderboard',
	showLeaderboard: 'Show Leaderboard',
	backToRound: 'Back to Last Round',
	changeSettings: 'Change Settings',
	gameOver: 'Game Over',
	wins: '{name} wins!',
	youWin: 'You win!',
	tie: 'It’s a tie!',
	hostCanRestart: 'The host can start another game.',
	thisRound: 'This Round',
	scoringHint:
		'100 points for every guess left over, plus up to 300 for speed (one less each second).',
	time: 'Time',
	solvedCount: '{n} of {total} solved',
	avgTime: 'avg. {time}',
	bestTime: 'best {time}',
	plusPoints: '+{n}',
	notSolved: 'Not solved',
	satOut: 'Sat out',
	showDefinition: 'Show Definition',
	lookingUp: 'Looking it up…',
	noDefinition: 'No definition found for this word.',
	tryAgain: 'Try Again',
	showExample: 'Use It in a Sentence',
	noExample: 'There’s no example sentence for this word.',
	source: 'Source: Wiktionary',
	points: '{n} pts',
	playAgain: 'Play Again',
	waitHost: 'Waiting for the host.',
	nextRound: 'Next Round',
	waitNext: 'Waiting for the host to start the next round.',
	otherPlayers: 'Other players',
	solo: 'You’re playing solo. Share the code {code} to add friends.',
	yourScore: 'Your score:',
	solvedIn: 'Solved in {n} · {time}',
	outOfGuesses: 'Out of guesses',
	guessOf: '{n} of {total}',
	thinking: 'Thinking…',
	left: 'Left',

	yourGuesses: 'Your guesses',
	empty: 'empty',
	keyboard: 'Keyboard',
	enter: 'Enter',
	delete: 'Delete',
	'mark.correct': 'correct',
	'mark.present': 'wrong spot',
	'mark.absent': 'not in the word',

	'style.thumbs': 'Thumbs',
	'style.critters': 'Critters',
	'style.moods': 'Moods',
	'style.bears': 'Bears',
	'style.cats': 'Cats',
	'style.pixel-art': 'Pixel',

	'error.reload': 'Something went wrong. Reload the page.',
	'error.noName': 'Enter a name first.',
	'error.roomFull': 'This room is full.',
	'error.tooManyRooms': 'Too many rooms created. Wait a minute.',
	'error.serverFull': 'The server is full right now. Try again later.',
	'error.tooManyAttempts': 'Too many attempts. Wait a minute.',
	'error.noRoom': 'There’s no room with that code.',
	'error.hostOnly': 'Only the host can do that.',
	'error.alreadyRunning': 'The game is already running.',
	'error.notNow': 'That isn’t possible right now.',
	'error.joinFirst': 'Join a room first.',
	'error.roundDone': 'You’re done for this round.',
	'error.tooShort': 'Not enough letters',
	'error.notInList': 'Not in the word list',
	'error.lookupFailed': 'The dictionary couldn’t be reached.',
	'error.timeout': 'The server didn’t answer. Try again.'
} as const;

export type MessageKey = keyof typeof EN;

const DE: Readonly<Record<MessageKey, string>> = {
	tagline: 'Errate dasselbe Wort wie deine Freunde und sieh live zu, wie sich ihre Felder füllen.',
	yourName: 'Dein Name',
	namePlaceholder: 'z. B. Sam',
	nameMissing: 'Gib einen Namen ein, damit deine Freunde wissen, wer du bist.',
	wordLanguage: 'Sprache der Wörter',
	createRoom: 'Raum erstellen',
	roomCode: 'Raumcode',
	join: 'Beitreten',
	codeMissing: 'Gib den 4-stelligen Raumcode ein.',
	codeLength: 'Raumcodes haben 4 Buchstaben.',

	shuffle: 'Würfeln',
	style: 'Stil',
	background: 'Hintergrund',
	color: 'Farbe {n} von {total}',

	room: 'Raum',
	copyInvite: 'Einladungslink kopieren',
	copyLink: 'Link kopieren',
	linkCopied: 'Link kopiert',
	copyFailed: 'Kopieren fehlgeschlagen',
	leaveRoom: 'Raum verlassen',
	leave: 'Verlassen',
	joinRoomTitle: 'Raum {code} beitreten',
	joinRoom: 'Beitreten',
	cantJoin: 'Beitritt zu {code} nicht möglich',
	backToStart: 'Zur Startseite',
	connecting: 'Verbinde…',

	players: 'Spieler',
	host: 'Host',
	you: 'Du',
	shareCode: 'Teile den Raumcode, damit deine Freunde beitreten können.',
	gameSettings: 'Spieleinstellungen',
	rounds: 'Runden',
	fewerRounds: 'Weniger Runden',
	moreRounds: 'Mehr Runden',
	language: 'Sprache',
	startGame: 'Spiel starten',
	waitStart: 'Warte, bis der Host das Spiel startet.',

	roundOf: 'Runde {round} von {total}',
	solvedWait: 'Geschafft! Warte auf die anderen…',
	failedWait: 'Keine Versuche mehr. Warte auf die anderen…',
	wordWas: 'Das Wort war',
	leaderboard: 'Bestenliste',
	showLeaderboard: 'Bestenliste anzeigen',
	backToRound: 'Zurück zur letzten Runde',
	changeSettings: 'Einstellungen ändern',
	gameOver: 'Spiel vorbei',
	wins: '{name} gewinnt!',
	youWin: 'Du hast gewonnen!',
	tie: 'Unentschieden!',
	hostCanRestart: 'Der Host kann ein neues Spiel starten.',
	thisRound: 'Diese Runde',
	scoringHint:
		'100 Punkte für jeden übrigen Versuch, dazu bis zu 300 fürs Tempo (jede Sekunde einer weniger).',
	time: 'Zeit',
	solvedCount: '{n} von {total} gelöst',
	avgTime: 'Ø {time}',
	bestTime: 'Bestzeit {time}',
	plusPoints: '+{n}',
	notSolved: 'Nicht gelöst',
	satOut: 'Ausgesetzt',
	showDefinition: 'Definition anzeigen',
	lookingUp: 'Wird nachgeschlagen…',
	noDefinition: 'Für dieses Wort wurde keine Definition gefunden.',
	tryAgain: 'Nochmal versuchen',
	showExample: 'In einem Satz zeigen',
	noExample: 'Für dieses Wort gibt es keinen Beispielsatz.',
	source: 'Quelle: Wiktionary',
	points: '{n} Pkt.',
	playAgain: 'Nochmal spielen',
	waitHost: 'Warte auf den Host.',
	nextRound: 'Nächste Runde',
	waitNext: 'Warte, bis der Host die nächste Runde startet.',
	otherPlayers: 'Andere Spieler',
	solo: 'Du spielst allein. Teile den Code {code}, um Freunde einzuladen.',
	yourScore: 'Deine Punkte:',
	solvedIn: 'Gelöst in {n} · {time}',
	outOfGuesses: 'Keine Versuche mehr',
	guessOf: '{n} von {total}',
	thinking: 'Überlegt…',
	left: 'Gegangen',

	yourGuesses: 'Deine Versuche',
	empty: 'leer',
	keyboard: 'Tastatur',
	enter: 'Enter',
	delete: 'Löschen',
	'mark.correct': 'richtig',
	'mark.present': 'falsche Stelle',
	'mark.absent': 'nicht im Wort',

	'style.thumbs': 'Daumen',
	'style.critters': 'Viecher',
	'style.moods': 'Gesichter',
	'style.bears': 'Bären',
	'style.cats': 'Katzen',
	'style.pixel-art': 'Pixel',

	'error.reload': 'Etwas ist schiefgelaufen. Lade die Seite neu.',
	'error.noName': 'Gib zuerst einen Namen ein.',
	'error.roomFull': 'Dieser Raum ist voll.',
	'error.tooManyRooms': 'Zu viele Räume erstellt. Warte eine Minute.',
	'error.serverFull': 'Der Server ist gerade voll. Versuch es später nochmal.',
	'error.tooManyAttempts': 'Zu viele Versuche. Warte eine Minute.',
	'error.noRoom': 'Es gibt keinen Raum mit diesem Code.',
	'error.hostOnly': 'Das kann nur der Host.',
	'error.alreadyRunning': 'Das Spiel läuft bereits.',
	'error.notNow': 'Das geht gerade nicht.',
	'error.joinFirst': 'Tritt zuerst einem Raum bei.',
	'error.roundDone': 'Du bist in dieser Runde fertig.',
	'error.tooShort': 'Zu wenige Buchstaben',
	'error.notInList': 'Nicht in der Wortliste',
	'error.lookupFailed': 'Das Wörterbuch ist gerade nicht erreichbar.',
	'error.timeout': 'Der Server antwortet nicht. Versuch es nochmal.'
};

const MESSAGES: Readonly<Record<Language, Readonly<Record<MessageKey, string>>>> = {
	en: EN,
	de: DE
};

/** Saved choice first, then the browser's language. */
function initialLanguage(): Language {
	if (!browser) return 'en';
	const saved: string | null = localStorage.getItem(KEY);
	if (saved === 'en' || saved === 'de') return saved;
	return navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en';
}

/**
 * The page's language. It follows the word language: the choice on the start page, and inside
 * a room the language the host picked.
 */
export const ui: { lang: Language } = $state({ lang: initialLanguage() });

export function setLanguage(lang: Language): void {
	ui.lang = lang;
	if (!browser) return;
	localStorage.setItem(KEY, lang);
}

/** Looks up a message in the page's language and fills in `{name}` placeholders. */
export function t(key: MessageKey, params: Readonly<Record<string, string | number>> = {}): string {
	return MESSAGES[ui.lang][key].replace(/\{(\w+)}/g, (whole: string, name: string): string =>
		name in params ? String(params[name]) : whole
	);
}

export function errorText(code: ErrorCode): string {
	return t(`error.${code}`);
}

export function markText(mark: Mark): string {
	return t(`mark.${mark}`);
}

export function styleLabel(style: AvatarStyle): string {
	return t(`style.${style}`);
}

/** Language names stay in their own language, so people can always find theirs. */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = { en: 'English', de: 'Deutsch' };
