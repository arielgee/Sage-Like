"use strict"

/////////////////////////////////////////////////////////////////////////////////////////////
const LOCALIZATION_DEFAULT_MODE = "browser";
const LOCALIZATION_SUPPORTED_LOCALES = Object.freeze(["en", "fr", "he", "ja"]);

/////////////////////////////////////////////////////////////////////////////////////////////
const localization = (function() {

	let m_selectedLocale = LOCALIZATION_DEFAULT_MODE;
	let m_effectiveLocale = "en";
	let m_selectedCatalog = null;
	let m_fallbackCatalog = null;
	let m_readyPromise = null;

	////////////////////////////////////////////////////////////////////////////////////
	function normalizeLocale(locale) {
		if(typeof(locale) !== "string" || locale.length === 0) return "";
		const normalized = locale.toLowerCase().replace("_", "-").split("-")[0];
		return LOCALIZATION_SUPPORTED_LOCALES.includes(normalized) ? normalized : "";
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getBrowserBaseLocale() {
		return normalizeLocale(browser.i18n.getUILanguage()) || "en";
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getDocumentDirection() {
		return (getResolvedLocale() === "he") ? "rtl" : "ltr";
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getDocumentLanguage() {
		if(m_selectedLocale === LOCALIZATION_DEFAULT_MODE) {
			return browser.i18n.getUILanguage();
		}
		return getResolvedLocale();
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getResolvedLocale() {
		if(m_selectedLocale === LOCALIZATION_DEFAULT_MODE) {
			return getBrowserBaseLocale();
		}
		return m_effectiveLocale;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function parseJsonWithComments(jsonText) {
		let inString = false;
		let stringQuote = "";
		let escaped = false;
		let inLineComment = false;
		let inBlockComment = false;
		let out = "";

		for(let i = 0; i < jsonText.length; ++i) {
			const ch = jsonText[i];
			const next = (i + 1 < jsonText.length) ? jsonText[i + 1] : "";

			if(inLineComment) {
				if(ch === "\n" || ch === "\r") {
					inLineComment = false;
					out += ch;
				}
				continue;
			}

			if(inBlockComment) {
				if(ch === "*" && next === "/") {
					inBlockComment = false;
					++i;
				}
				continue;
			}

			if(inString) {
				out += ch;
				if(escaped) {
					escaped = false;
				} else if(ch === "\\") {
					escaped = true;
				} else if(ch === stringQuote) {
					inString = false;
					stringQuote = "";
				}
				continue;
			}

			if(ch === "\"" || ch === "'") {
				inString = true;
				stringQuote = ch;
				out += ch;
				continue;
			}

			if(ch === "/" && next === "/") {
				inLineComment = true;
				++i;
				continue;
			}

			if(ch === "/" && next === "*") {
				inBlockComment = true;
				++i;
				continue;
			}

			out += ch;
		}

		return JSON.parse(out);
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function loadCatalog(locale) {
		try {
			const response = await fetch(browser.runtime.getURL(`_locales/${locale}/messages.json`));
			if(!response.ok) throw new Error(`HTTP ${response.status}`);
			return parseJsonWithComments(await response.text());
		} catch(error) {
			console.log("[Sage-Like] Failed to load locale catalog", locale, error);
			return null;
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function applySubstitutions(message, placeholders, substitutions) {
		if(typeof(message) !== "string") return "";
		if(substitutions === null || substitutions === undefined) return message;

		const values = Array.isArray(substitutions) ? substitutions.map(x => String(x)) : [String(substitutions)];
		let result = message;

		if(!!placeholders && typeof(placeholders) === "object") {
			for(const [name, details] of Object.entries(placeholders)) {
				const idx = parseInt(String(details?.content ?? "").replace(/\$/g, ""), 10) - 1;
				if(idx >= 0 && idx < values.length) {
					result = result.replaceAll(`$${name}$`, values[idx]);
				}
			}
		}

		for(let i=0; i<values.length; ++i) {
			result = result.replaceAll(`$${i+1}$`, values[i]);
			result = result.replaceAll(`$${i+1}`, values[i]);
		}

		return result;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getCatalogMessage(catalog, messageName, substitutions = null) {
		if(!catalog || !catalog[messageName] || typeof(catalog[messageName].message) !== "string") {
			return null;
		}
		const entry = catalog[messageName];
		return applySubstitutions(entry.message, entry.placeholders, substitutions);
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function initialize() {

		if(m_readyPromise !== null) {
			return m_readyPromise;
		}

		m_readyPromise = (async () => {

			const selectedLocale = normalizeLocale(await prefs.getUILocale()) || LOCALIZATION_DEFAULT_MODE;

			m_selectedLocale = selectedLocale;
			m_effectiveLocale = (selectedLocale === LOCALIZATION_DEFAULT_MODE) ? getBrowserBaseLocale() : selectedLocale;

			if(m_selectedLocale !== LOCALIZATION_DEFAULT_MODE) {
				m_selectedCatalog = await loadCatalog(m_effectiveLocale);
				m_fallbackCatalog = (m_effectiveLocale === "en") ? m_selectedCatalog : await loadCatalog("en");
			}
		})();

		try {
			await m_readyPromise;
		} catch(error) {
			console.log("[Sage-Like] Failed to initialize localization", error);
			m_selectedLocale = LOCALIZATION_DEFAULT_MODE;
			m_effectiveLocale = getBrowserBaseLocale();
			m_selectedCatalog = null;
			m_fallbackCatalog = null;
		}

		return m_readyPromise;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getMessage(messageName, substitutions = null) {

		if(messageName === "@@bidi_dir") return getDocumentDirection();
		if(messageName === "@@ui_locale") return getDocumentLanguage();

		if(m_selectedLocale === LOCALIZATION_DEFAULT_MODE || m_selectedCatalog === null) {
			return null;
		}

		let message = getCatalogMessage(m_selectedCatalog, messageName, substitutions);
		if(message !== null) return message;

		message = getCatalogMessage(m_fallbackCatalog, messageName, substitutions);
		return message;
	}

	return {
		defaultMode: LOCALIZATION_DEFAULT_MODE,
		supportedLocales: LOCALIZATION_SUPPORTED_LOCALES,
		initialize: initialize,
		getMessage: getMessage,
		getDocumentDirection: getDocumentDirection,
		getDocumentLanguage: getDocumentLanguage,
		getResolvedLocale: getResolvedLocale,
		getSelectedLocale: () => m_selectedLocale,
	};
})();

/////////////////////////////////////////////////////////////////////////////////////////////
const i18n = (messageName, substitutions = null) => {
	const localizedMessage = localization.getMessage(messageName, substitutions);
	return (localizedMessage !== null ? localizedMessage : browser.i18n.getMessage(messageName, substitutions));
};

/////////////////////////////////////////////////////////////////////////////////////////////
class Locker {
	#_lockRequestCounter = 0
	lock() {
		this.#_lockRequestCounter++;
	}
	unlock() {
		if(this.#_lockRequestCounter > 0) {
			this.#_lockRequestCounter--;
		}
	}
	get isUnlocked() {
		return (this.#_lockRequestCounter === 0);
	}
}

/////////////////////////////////////////////////////////////////////////////////////////////
class StoredKeyedItems {
	constructor() {
		if (new.target.name === "StoredKeyedItems") {
			throw new Error(new.target.name + ".constructor: Don't do that");
		}
		this._items = {};
	}

	//////////////////////////////////////////
	set(key, value, saveToStorage = true) {
		this._items[key] = !!value ? value : {};
		if(saveToStorage) this.setStorage();
	}

	//////////////////////////////////////////
	remove(key, saveToStorage = true) {
		delete this._items[key];
		if(saveToStorage) this.setStorage();
	}

	//////////////////////////////////////////
	get length() {
		return Object.keys(this._items).length;
	}

	//////////////////////////////////////////
	exist(key) {
		return this._items.hasOwnProperty(key);
	}

	//////////////////////////////////////////
	value(key) {
		// return a cloned item to prevent modifications to items in _items w/o using set()
		return this._items.hasOwnProperty(key) ? Object.assign({}, this._items[key]) : undefined;
	}

	//////////////////////////////////////////
	clear(saveToStorage = true) {
		this._items = {};
		if(saveToStorage) this.setStorage();
	}

	//////////////////////////////////////////
	maintenance() {
		return new Promise((resolve) => {
			this.getStorage().then(() => {

				// for version upgrade need to update values; add/remove modified properties
				for(let key in this._items) {
					this.set(key, {}, false);
				}
				this.setStorage();
				resolve();
			})
		});
	}
}

/////////////////////////////////////////////////////////////////////////////////////////////
const Global = (function() {

	const _EXTRA_URL_PARAM_NO_REDIRECT_SPLIT = Object.freeze(["_SLWxoPenuRl", "nOtinFEeDPREVIew"]);

	const _VIEW_CONTENT_LOAD_FLAG = Object.freeze({
		NO_VIEW_LOADED:		parseInt("00", 2),
		TREE_VIEW_LOADED:	parseInt("01", 2),
		LIST_VIEW_LOADED:	parseInt("10", 2),
		ALL_VIEWS_LOADED:	parseInt("11", 2),
	});

	const _FEED_PREVIEW_REQ_SOURCE = Object.freeze({
		NONE: "",
		BK_WEB_REQUEST: "bwr",
		PAGE_POPUP: "ppu",
		CONTEXTMENU_TREE_HANDLER: "cth",
		DISCOVERY_VIEW: "dsv",
		RSS_TREE_VIEW: "rtv",
		CONTEXTMENU_PAGE_LINK: "cpl",
	});

	const _HEADER_AUTHORIZATION_BASIC_NULL = Object.freeze({ Authorization: "Basic " + btoa(":") });

	const _DEFAULT_VALUE_OF_DATE = 0;
	const _DEFAULT_DATE = () => new Date(_DEFAULT_VALUE_OF_DATE);

	const _SIDEBAR_ICONS_CLASSIC_COLORS = {
		"0": "#000000",	// Black
		"1": "#C5C5C0",	// Light Gray
		"2": "#C51010",	// Red
		"3": "#F3C33B",	// Yellow
		"4": "#45C2FF",	// Blue
		"5": "#91CB4C",	// Green
		"6": "#F476CB",	// Pink
	};

	const _SIDEBAR_ICONS_COLOR_PAIR = (value) => {

		if( (/^[0-6]$/.test(value)) ) {
			return { id: parseInt(value), color: _SIDEBAR_ICONS_CLASSIC_COLORS[value] };
		}

		value = value.toUpperCase();

		if( (/^#[0-9A-F]{6}$/.test(value)) ) {
			const key = Object.keys(_SIDEBAR_ICONS_CLASSIC_COLORS).find(key => _SIDEBAR_ICONS_CLASSIC_COLORS[key] === value);
			return ( !!key ? { id: parseInt(key), color: value } : { color: value } );
		}

		return { id: 0, color: "#000000", invalid: true };	// Default to black
	};

	const _CHECKBOX_TRI_STATES = {
		UNCHECKED: 0,
		INDETERMINATE: 1,
		CHECKED: 2,
	};

	return Object.freeze({
		ID_UL_RSS_TREE_VIEW: "rssTreeView",
		ID_UL_RSS_LIST_VIEW: "rssListView",

		// RSS Tree View classes
		CLS_RTV_LI_TREE_ITEM: "rtvTreeItem",
		CLS_RTV_LI_TREE_FOLDER: "rtvTreeFolder",
		CLS_RTV_LI_TREE_FEED: "rtvTreeFeed",
		CLS_RTV_DIV_TREE_ITEM_ICON_CAPTION: "rtvIconCaption",
		CLS_RTV_SVG_TREE_ITEM_ICON: "rtvIcon",
		CLS_RTV_DIV_TREE_ITEM_CAPTION: "rtvCaption",
		CLS_RTV_SPAN_TREE_ITEM_CAPTION_TITLE: "rtvCaptionTitle",
		CLS_RTV_SPAN_TREE_ITEM_CAPTION_STATS: "rtvCaptionStats",

		// RSS List View classes
		CLS_RLV_LI_LIST_ITEM: "rlvListItem",

		// Message IDs
		MSG_ID_PREFERENCES_CHANGED:						101,
		MSG_ID_SET_PRIORITY_SELECTED_ITEM_ID:			102,
		MSG_ID_SUSPEND_BOOKMARKS_EVENT_LISTENER:		103,
		MSG_ID_RESTORE_BOOKMARKS_EVENT_LISTENER:		104,
		MSG_ID_SET_CONFIRMED_PAGE_FEEDS:				105,
		MSG_ID_GET_CONFIRMED_PAGE_FEEDS:				106,
		MSG_ID_GET_PAGE_DATA:							107,
		MSG_ID_WAIT_AND_HIDE_POPUP:						108,
		MSG_ID_ADD_NEW_DISCOVERED_FEEDS:				109,
		MSG_ID_RSS_TREE_CREATED_OK:						110,
		MSG_ID_CLOSE_ALL_SIDEBAR_PANELS:				111,
		MSG_ID_UPDATE_RLV_FEED_ITEMS_STATE_TO_VISITED:	112,
		MSG_ID_QUERY_INJECTED_CONTENT:					113,
		MSG_ID_UPDATE_POPUP_DISPLAY:					114,
		MSG_ID_DONT_SHOW_READER_MODE_FAILED_MSG:		115,

		// Message Details IDs
		MSGD_PREF_CHANGE_ALL:									1001,
		MSGD_PREF_CHANGE_ROOT_FOLDER:							1002,
		MSGD_PREF_CHANGE_CHECK_FEEDS_INTERVAL:					1003,
		MSGD_PREF_CHANGE_CHECK_FEEDS_WHEN_SB_CLOSED:			1004,
		MSGD_PREF_CHANGE_CHECK_FEEDS_METHOD:					1005,
		MSGD_PREF_CHANGE_SHOW_FEED_STATS:						1006,
		MSGD_PREF_CHANGE_SHOW_FEED_ITEM_DESC:					1007,
		MSGD_PREF_CHANGE_FEED_ITEM_DESC_DELAY:					1008,
		MSGD_PREF_CHANGE_SHOW_FEED_ITEM_DESC_ATTACH:			1009,
		MSGD_PREF_CHANGE_FEED_ITEM_DESC_COLORS:					1010,
		MSGD_PREF_CHANGE_DETECT_FEEDS_IN_WEB_PAGE:				1011,
		MSGD_PREF_CHANGE_UI_DENSITY:							1012,
		MSGD_PREF_CHANGE_FONT_NAME:								1013,
		MSGD_PREF_CHANGE_FONT_SIZE_PERCENT:						1014,
		MSGD_PREF_CHANGE_COLORS:								1015,
		MSGD_PREF_CHANGE_CUSTOM_CSS_SOURCE:						1016,
		MSGD_PREF_CHANGE_ANIMATED_SLIDE_DOWN_PANEL:				1017,
		MSGD_PREF_CHANGE_SORT_FEED_ITEMS:						1018,
		MSGD_PREF_CHANGE_STRICT_RSS_CONTENT_TYPES:				1019,
		MSGD_PREF_CHANGE_SHOW_TRY_OPEN_LINK_IN_FEED_PREVIEW:	1020,
		MSGD_PREF_CHANGE_TREE_CTX_MNU_HIDDEN_ITEMS:				1021,
		MSGD_PREF_CHANGE_LIST_CTX_MNU_HIDDEN_ITEMS:				1022,
		MSGD_PREF_CHANGE_INCREASE_UNVISITED_FONT_SIZE:			1023,
		MSGD_PREF_CHANGE_CHECK_FEEDS_ON_SB_OPEN:				1024,
		MSGD_PREF_CHANGE_BYPASS_CACHE:							1025,

		ROOT_FEEDS_FOLDER_ID_NOT_SET: "_rootFeedsFolderIdNotSet_",
		BOOKMARKS_ROOT_GUID: "root________",
		BOOKMARKS_ROOT_MENU_GUID: "menu________",
		DEFAULT_FEEDS_BOOKMARKS_FOLDER_NAME: "Sage-Like Feeds",
		STR_TITLE_EMPTY: "<no title>",
		EXTRA_URL_PARAM_NO_REDIRECT_SPLIT: _EXTRA_URL_PARAM_NO_REDIRECT_SPLIT,
		EXTRA_URL_PARAM_NO_REDIRECT: _EXTRA_URL_PARAM_NO_REDIRECT_SPLIT.join("="),

		VIEW_CONTENT_LOAD_FLAG: _VIEW_CONTENT_LOAD_FLAG,
		FEED_PREVIEW_REQ_SOURCE: _FEED_PREVIEW_REQ_SOURCE,

		HEADER_AUTHORIZATION_BASIC_NULL: _HEADER_AUTHORIZATION_BASIC_NULL,

		DEFAULT_VALUE_OF_DATE: _DEFAULT_VALUE_OF_DATE,
		DEFAULT_DATE: _DEFAULT_DATE,

		SIDEBAR_ICONS_COLOR_PAIR: _SIDEBAR_ICONS_COLOR_PAIR,

		CHECKBOX_TRI_STATES: _CHECKBOX_TRI_STATES,
	});
})();

/////////////////////////////////////////////////////////////////////////////////////////////
const slPrototypes = (function() {

	const REGEX_FORMAT_PLACEHOLDER = /{[0-9]+}/g;
	const REGEX_MULTIPLE_WHITE_SPACES = /\s{2,}/g;
	const REGEX_REG_EXP_SPECIAL_CHARS = /[\-\[\]\/\{\}\(\)\*\+\?\.\\\^\$\|]/g;
	const LONG_DATE_TIME_FORMAT_OPTIONS = { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" };
	const SHORT_DATE_TIME_FORMAT_OPTIONS = { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" };

	//////////////////////////////////////////////////////////////////////
	String.prototype.format = function(args) {
		return this.replace(REGEX_FORMAT_PLACEHOLDER, (item) => {
			let intVal = parseInt(item.substring(1, item.length - 1));
			if (intVal >= 0 && (args[intVal] !== undefined)) {
				return args[intVal];
			}
			return "";
		});
	};

	//////////////////////////////////////////////////////////////////////
	String.prototype.midTrunc = function(n) {
		return (!n || n < 3 || this.length <= n) ? this : this.slice(0, Math.ceil((n-1)/2)) + "\u2026" + this.slice(-Math.floor((n-1)/2));
	};

	//////////////////////////////////////////////////////////////////////
	String.prototype.consolidateWhiteSpaces = function() {
		return this.trim().replace(REGEX_MULTIPLE_WHITE_SPACES, " ")
	};

	//////////////////////////////////////////////////////////////////////
	String.prototype.escapeRegExp = function() {
		return this.replace(REGEX_REG_EXP_SPECIAL_CHARS, "\\$&");
	};

	//////////////////////////////////////////////////////////////////////
	Date.prototype.toWebExtensionLocaleString = function() {
		return this.toLocaleString(localization.getDocumentLanguage(), LONG_DATE_TIME_FORMAT_OPTIONS);
	};

	//////////////////////////////////////////////////////////////////////
	Date.prototype.toWebExtensionLocaleShortString = function() {
		return this.toLocaleString(localization.getDocumentLanguage(), SHORT_DATE_TIME_FORMAT_OPTIONS);
	};

	//////////////////////////////////////////////////////////////////////
	Date.prototype.getRelativeTimeString = function() {

		// using NO-BREAK SPACE instead of regular space so its textual signature will be unique for replacements

		let msSpan = Date.now() - this.getTime();
		const isPast = msSpan > 0;
		let v, unit;

		msSpan = Math.abs(msSpan);

		if(		(v = Math.trunc(msSpan/31536000000)) > 0) unit = (v > 1 ? "years" : "year");		// ms in 1 year : 31536000000 (1000*60*60*24*365)
		else if((v = Math.trunc(msSpan/2592000000))  > 0) unit = (v > 1 ? "months" : "month");		// ms in 1 mon  :  2592000000 (1000*60*60*24*30)
		else if((v = Math.trunc(msSpan/86400000))    > 0) unit = (v > 1 ? "days" : "day");			// ms in 1 day  :    86400000 (1000*60*60*24)
		else if((v = Math.trunc(msSpan/3600000))     > 0) unit = (v > 1 ? "hours" : "hour");		// ms in 1 hour :     3600000 (1000*60*60)
		else if((v = Math.trunc(msSpan/60000))       > 0) unit = (v > 1 ? "minutes" : "minute");	// ms in 1 min  :       60000 (1000*60)
		else if((v = Math.trunc(msSpan/1000))        > 0) unit = (v > 1 ? "seconds" : "second");	// ms in 1 sec  :        1000
		else return i18n("js_commonRelativeTimeJustNow").replace(/ /g, "\u00a0"); // 'NO-BREAK SPACE'

		const unitKey = i18n("js_commonRelativeTime_" + unit, v.toString());

		return (isPast ? i18n("js_commonRelativeTimeAgo", unitKey) : i18n("js_commonRelativeTimeIn", unitKey)).replace(/ /g, "\u00a0"); // 'NO-BREAK SPACE'
	};

	//////////////////////////////////////////////////////////////////////
	Array.prototype.includesSome = function(targetAry) {
		if(Array.isArray(targetAry)) {
			return targetAry.some((n) => this.includes(n));
		} else {
			throw "Not an instance of Array";
		}
	};

	//////////////////////////////////////////////////////////////////////
	Array.prototype.filterInPlace = function(callbackFn) {
		let i = 0, j = 0;
		while(i < this.length) {
			if(callbackFn(this[i], i, this)) {
				this[j++] = this[i];
			}
			i++;
		}
		this.length = j;
		return this;
	};
})();

/////////////////////////////////////////////////////////////////////////////////////////////
const HTMLStringPrototypes = (() => {

	///////// helper functions to generate regex patterns for tags ///////////////////////////////////////////////////////////////////
	const regexSrc_anyTag = (tagNames) => `<\\s*\\/??\\s*${tagNames}(?:\\s+[\\s\\S]*?)?>`;
	const regexSrc_openingTag = (tagNames) => `<\\s*${tagNames}(?:\\s+[\\s\\S]*?)?>`;
	const regexSrc_containerTag = (tagNames) => `<\\s*${tagNames}(?:\\s+[\\s\\S]*?)?>(?:[\\s\\S]*?<\\s*\\/\\s*${tagNames}\\s*>)?`;

	///////// HTML entities and reserved markup characters ///////////////////////////////////////////////////////////////////////////
	const HTML_ENTITIES = {
		"&quot;": "\"",
		"&apos;": "'",
		"&nbsp;": " ",
		"&emsp;": " ",
		"&reg;": "®",
		"&copy;": "©",
		"&trade;": "™",
		"&cent;": "¢",
		"&pound;": "£",
		"&yen;": "¥",
		"&euro;": "€",
		"&raquo;": "»",
		"&laquo;": "«",
		"&bull;": "•",
		"&mdash;": "—",
	};
	const HTML_CHEVRON_ENTITIES = {
		"&lt;": "<",
		"&gt;": ">",
	};
	const REGEX_HTML_ENTITIES = new RegExp(Object.keys(HTML_ENTITIES).join("|"), "g");
	const REGEX_HTML_CHEVRON_ENTITIES = new RegExp(`(?<=<[^<>]*?)(?:${Object.keys(HTML_CHEVRON_ENTITIES).join("|")})(?=[^<>]*?>)`, "g"); // groups legend: (positive lookbehind assertion)(chevrons)(positive lookahead assertion)
	// to support 'i' flag in the above regex, ensure that map lookups are using the '.toLowerCase()' version of the match

	///////// reserved markup characters that need to be escaped or unescaped ////////////////////////////////////////////////////////
	const RESERVED_MARKUP_ENTITIES = {
		"&lt;": "<",
		"&gt;": ">",
		"&amp;": "&",
		"&quot;": "\"",
		"&#039;": "'",		// Legacy
		"&#39;": "'",		// Canonical. when reverse in RESERVED_MARKUP_CHARS, last one wins and overwrites legacy
	};
	const RESERVED_MARKUP_CHARS = Object.fromEntries(Object.entries(RESERVED_MARKUP_ENTITIES).map(([key, value]) => [value, key]));
	const REGEX_RESERVED_MARKUP_ENTITIES = new RegExp(Object.keys(RESERVED_MARKUP_ENTITIES).join("|"), "g");	// to support 'i' flag, ensure that map lookups are using the '.toLowerCase()' version of the match
	const REGEX_RESERVED_MARKUP_CHARS = new RegExp(`[${Object.keys(RESERVED_MARKUP_CHARS).join("")}]`, "g");

	///////// unsafe tags are those that can execute code or load external resources /////////////////////////////////////////////////
	//										|-------------void-elements--------------||--------------------container-elements---------------------|
	const UNSAFE_HTML_TAG_NAMES_REGEX_SRC = ["frame", "embed", "link", "meta", "base", "script", "iframe", "frameset", "object", "applet", "style"].join("|");
	const REGEX_UNSAFE_CONTAINER_TAGS = new RegExp(regexSrc_containerTag(`(?:${UNSAFE_HTML_TAG_NAMES_REGEX_SRC})`), "gi");
	const REGEX_IMG_OPENING_TAG = new RegExp(regexSrc_openingTag("img"), "gi");
	const REGEX_WIDTH_ATTR_1PX = /\bwidth\s*=\s*['"]?0*1\b/i;
	const REGEX_HEIGHT_ATTR_1PX = /\bheight\s*=\s*['"]?0*1\b/i;
	const REGEX_ANY_OPENING_TAG = new RegExp(regexSrc_openingTag("[a-zA-Z0-9\\-_]+"), "g");
	const REGEX_EVENT_ATTRIBUTE = /\bon\w+\s*=\s*(?:"[\s\S]*?"|'[\s\S]*?'|[^\s>]+)/gi;
	const REGEX_JS_PROTOCOL = /\b(?:href|src|action)\s*=\s*(?:"\s*javascript\s*:[\s\S]*?"|'\s*javascript\s*:[\s\S]*?'|javascript\s*:[^\s>]+)/gi;

	///////// generic tags that we might want to remove for other reasons ////////////////////////////////////////////////////////////
	const PATTERN = {
		reAnyTag: new RegExp(regexSrc_anyTag("[a-zA-Z0-9\\-_]+"), "g"),
		reBrTag: new RegExp(regexSrc_anyTag("br"), "gi"),
		reMultiBrTags: new RegExp(`(?:${regexSrc_anyTag("br")}){2,}`, "gi"),
		re3PlusBrTags: new RegExp(`(?:${regexSrc_anyTag("br")}){3,}`, "gi"),
		reStartMultiBrTags: new RegExp(`^(?:\\s*${regexSrc_anyTag("br")}\\s*)+`, "i"),
		reAnyImgTag: new RegExp(regexSrc_anyTag("img"), "gi"),
		reAnyAnchorTag: new RegExp(regexSrc_anyTag("a"), "gi"),
		reStyleAttribute: /\bstyle\s*=\s*(?:"[\s\S]*?"|'[\s\S]*?'|[^\s>]+)/gi,
		reAudioVideoTag: new RegExp(regexSrc_containerTag("(?:audio|video)"), "gi"),
		reActiveContainerTags: new RegExp(`(?:${regexSrc_containerTag(`(?:${UNSAFE_HTML_TAG_NAMES_REGEX_SRC})`)}|${regexSrc_anyTag("a")})`, "gi"),
	};

	//////////////////////////////////////////////////////////////////////////////////
	function entityToLiteral(inputString) {
		return inputString
			.replace(/&(?:amp|#0*38|#x0*26);/gi, "&")													// First handle ampersand for cases like "&amp;#8211;" (long dash)
			.replace(/&#(\d+);/g, (_, number) => String.fromCharCode(number))							// Handle decimal numeric entities
			.replace(/&#x([0-9a-fA-F]+);/g, (_, number) => String.fromCharCode(parseInt(number, 16)))	// Handle hexadecimal numeric entities
			.replace(REGEX_HTML_ENTITIES, (match) => HTML_ENTITIES[match])								// Handle common named HTML entities
			.replace(REGEX_HTML_CHEVRON_ENTITIES, (match) => HTML_CHEVRON_ENTITIES[match]);				// LAST, Handle chevron entities within tags to ensure proper tag recognition
	}

	//////////////////////////////////////////////////////////////////////////////////
	String.HTML_PATTERN = PATTERN;

	//////////////////////////////////////////////////////////////////////////////////
	String.prototype.escapeMarkup = function() {
		return this.replace(REGEX_RESERVED_MARKUP_CHARS, (match) => RESERVED_MARKUP_CHARS[match]);
	};

	//////////////////////////////////////////////////////////////////////////////////
	String.prototype.unescapeMarkup = function() {
		return this.replace(REGEX_RESERVED_MARKUP_ENTITIES, (match) => RESERVED_MARKUP_ENTITIES[match]);
	};

	//////////////////////////////////////////////////////////////////////////////////
	String.prototype.replaceHTMLTags = function(rePattern, substitution = "") {
		return this.replace(rePattern, substitution);				// simple wrapper to make code more readable and indicate that the replacement is for HTML tags
	};

	//////////////////////////////////////////////////////////////////////////////////
	String.prototype.removeHTMLTags = function() {
		return entityToLiteral(this)			// ensure that tags are properly recognized and handled, even if they were encoded as entities
			.replace(PATTERN.reActiveContainerTags, "")
			.replace(PATTERN.reAnyTag, " ");
	};

	//////////////////////////////////////////////////////////////////////////////////
	String.prototype.removeUnsafeHTMLTags = function() {
		return entityToLiteral(this)			// ensure that tags are properly recognized and handled, even if they were encoded as entities
			.replace(REGEX_UNSAFE_CONTAINER_TAGS, "")
			.replace(REGEX_IMG_OPENING_TAG, (match) => (REGEX_WIDTH_ATTR_1PX.test(match) && REGEX_HEIGHT_ATTR_1PX.test(match)) ? "" : match)
			.replace(REGEX_ANY_OPENING_TAG, (match) => match.replace(REGEX_EVENT_ATTRIBUTE, "").replace(REGEX_JS_PROTOCOL, ""));
	};
})();

/////////////////////////////////////////////////////////////////////////////////////////////
const internalPrefs = (function() {

	// internal preferences

	// ATTENTION: If you add any new member to this object, you may need to update PREF_COUNTERS_FLAGS in resetCountersAndFlags() accordingly.
	const PREF = Object.freeze({
		OPEN_TREE_FOLDERS:						{ name: "pref_openSubTrees",					default: {}			},
		TREE_FEEDS_DATA:						{ name: "pref_treeFeedsData",					default: {}			},
		IS_EXTENSION_INSTALLED:					{ name: "pref_isExtensionInstalled",			default: null		},
		TREE_SELECTED_ITEM_ID:					{ name: "pref_treeSelectedItemId",				default: null		},
		TREE_SCROLL_TOP:						{ name: "pref_treeScrollTop",					default: 0			},
		SPLITTER_TOP:							{ name: "pref_splitterTop",						default: undefined	},
		MSG_SHOW_COUNT_DROP_INSIDE_FOLDER:		{ name: "pref_dropInsideFolderShowMsgCount",	default: 5			},
		FEEDS_FILTER:							{ name: "pref_feedsFilter",						default: ""			},
		AGGRESSIVE_DISCOVERY_LEVEL:				{ name: "pref_aggressiveDiscoveryLevel",		default: "0"		},
		MSG_SHOW_COUNT_HOVER_FILTER_TEXT_BOX:	{ name: "pref_hoverFilterTextBoxShowMsgCount",	default: 3			},
		MSG_SHOW_COUNT_REAPPLY_FILTER:			{ name: "pref_reapplyFilterShowMsgCount",		default: 3			},
		NOTEPAD_DARK_COLOR_SCHEME:				{ name: "pref_notepadDarkColorScheme",			default: undefined	},
		POPUP_SHOW_COUNT_NOTEPAD_HELP:			{ name: "pref_notepadHelpShowPopupCount",		default: 3			},
		MSG_SHOW_COUNT_UNAUTHORIZED_FEED:		{ name: "pref_unauthorizedFeedShowMsgCount",	default: 3			},
		NOTIFIED_FOR_NEW_VERSION_VALUE:			{ name: "pref_notifiedForNewVersionValue",		default: ""			},
		NOTIFIED_ABOUT_PERMISSIONS:				{ name: "pref_notifiedAboutPermissions",		default: false		},
		SHOW_FEED_MAX_ITEMS_MSG:				{ name: "pref_showFeedMaxItemsMsg",				default: true		},
		FEEDS_WITH_PARSING_ERRORS:				{ name: "pref_feedsWithParsingErrors",			default: {}			},
		MSG_SHOW_COUNT_READER_MODE_FAILED:		{ name: "pref_readerModeFailedShowMsgCount",	default: 3			},
		SHOW_READER_MODE_FAILED_MSG:			{ name: "pref_showReaderModeFailedMsg",			default: true		},
	});

	const m_localStorage = browser.storage.local;

	/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	function getOpenTreeFolders()					{ return _getPreferenceValue(PREF.OPEN_TREE_FOLDERS); }
	function getTreeFeedsData()						{ return _getPreferenceValue(PREF.TREE_FEEDS_DATA); }
	function getIsExtensionInstalled()				{ return _getPreferenceValue(PREF.IS_EXTENSION_INSTALLED); }
	function getTreeSelectedItemId()				{ return _getPreferenceValue(PREF.TREE_SELECTED_ITEM_ID); }
	function getTreeScrollTop()						{ return _getPreferenceValue(PREF.TREE_SCROLL_TOP); }
	function getSplitterTop()						{ return _getPreferenceValue(PREF.SPLITTER_TOP); }
	function getDropInsideFolderShowMsgCount()		{ return _getPreferenceValue(PREF.MSG_SHOW_COUNT_DROP_INSIDE_FOLDER); }
	function getFeedsFilter()						{ return _getPreferenceValue(PREF.FEEDS_FILTER); }
	function getAggressiveDiscoveryLevel()			{ return _getPreferenceValue(PREF.AGGRESSIVE_DISCOVERY_LEVEL); }
	function getMsgShowCountHoverFilterTextBox()	{ return _getPreferenceValue(PREF.MSG_SHOW_COUNT_HOVER_FILTER_TEXT_BOX); }
	function getMsgShowCountReapplyFilter()			{ return _getPreferenceValue(PREF.MSG_SHOW_COUNT_REAPPLY_FILTER); }
	function getNotepadDarkColorScheme()			{ return _getPreferenceValue(PREF.NOTEPAD_DARK_COLOR_SCHEME); }
	function getPopupShowCountNotepadHelp()			{ return _getPreferenceValue(PREF.POPUP_SHOW_COUNT_NOTEPAD_HELP); }
	function getMsgShowCountUnauthorizedFeed()		{ return _getPreferenceValue(PREF.MSG_SHOW_COUNT_UNAUTHORIZED_FEED); }
	function getNotifiedForNewVersionValue()		{ return _getPreferenceValue(PREF.NOTIFIED_FOR_NEW_VERSION_VALUE); }
	function getNotifiedAboutPermissions()			{ return _getPreferenceValue(PREF.NOTIFIED_ABOUT_PERMISSIONS); }
	function getShowFeedMaxItemsMsg()				{ return _getPreferenceValue(PREF.SHOW_FEED_MAX_ITEMS_MSG); }
	function getFeedsWithParsingErrors()			{ return _getPreferenceValue(PREF.FEEDS_WITH_PARSING_ERRORS); }
	function getMsgShowCountReaderModeFailed()		{ return _getPreferenceValue(PREF.MSG_SHOW_COUNT_READER_MODE_FAILED); }
	function getShowReaderModeFailedMsg()			{ return _getPreferenceValue(PREF.SHOW_READER_MODE_FAILED_MSG); }

	/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	function setOpenTreeFolders(value)					{ return _setPreferenceValue(PREF.OPEN_TREE_FOLDERS, value); }
	function setTreeFeedsData(value)					{ return _setPreferenceValue(PREF.TREE_FEEDS_DATA, value); }
	function setIsExtensionInstalled(value)				{ return _setPreferenceValue(PREF.IS_EXTENSION_INSTALLED, value); }
	function setTreeSelectedItemId(value)				{ return _setPreferenceValue(PREF.TREE_SELECTED_ITEM_ID, value); }
	function setTreeScrollTop(value)					{ return _setPreferenceValue(PREF.TREE_SCROLL_TOP, value); }
	function setSplitterTop(value)						{ return _setPreferenceValue(PREF.SPLITTER_TOP, value); }
	function setDropInsideFolderShowMsgCount(value)		{ return _setPreferenceValue(PREF.MSG_SHOW_COUNT_DROP_INSIDE_FOLDER, value); }
	function setFeedsFilter(value)						{ return _setPreferenceValue(PREF.FEEDS_FILTER, value); }
	function setAggressiveDiscoveryLevel(value)			{ return _setPreferenceValue(PREF.AGGRESSIVE_DISCOVERY_LEVEL, value); }
	function setMsgShowCountHoverFilterTextBox(value)	{ return _setPreferenceValue(PREF.MSG_SHOW_COUNT_HOVER_FILTER_TEXT_BOX, value); }
	function setMsgShowCountReapplyFilter(value)		{ return _setPreferenceValue(PREF.MSG_SHOW_COUNT_REAPPLY_FILTER, value); }
	function setNotepadDarkColorScheme(value)			{ return _setPreferenceValue(PREF.NOTEPAD_DARK_COLOR_SCHEME, value); }
	function setPopupShowCountNotepadHelp(value)		{ return _setPreferenceValue(PREF.POPUP_SHOW_COUNT_NOTEPAD_HELP, value); }
	function setMsgShowCountUnauthorizedFeed(value)		{ return _setPreferenceValue(PREF.MSG_SHOW_COUNT_UNAUTHORIZED_FEED, value); }
	function setNotifiedForNewVersionValue(value)		{ return _setPreferenceValue(PREF.NOTIFIED_FOR_NEW_VERSION_VALUE, value); }
	function setNotifiedAboutPermissions(value)			{ return _setPreferenceValue(PREF.NOTIFIED_ABOUT_PERMISSIONS, value); }
	function setShowFeedMaxItemsMsg(value)				{ return _setPreferenceValue(PREF.SHOW_FEED_MAX_ITEMS_MSG, value); }
	function setFeedsWithParsingErrors(value)			{ return _setPreferenceValue(PREF.FEEDS_WITH_PARSING_ERRORS, value); }
	function setMsgShowCountReaderModeFailed(value)		{ return _setPreferenceValue(PREF.MSG_SHOW_COUNT_READER_MODE_FAILED, value); }
	function setShowReaderModeFailedMsg(value)			{ return _setPreferenceValue(PREF.SHOW_READER_MODE_FAILED_MSG, value); }

	//////////////////////////////////////////////////////////////////////
	function getTreeViewRestoreData() {
		return new Promise((resolve) => {
			m_localStorage.get([
				PREF.TREE_SCROLL_TOP.name,
				PREF.TREE_SELECTED_ITEM_ID.name,
				PREF.FEEDS_FILTER.name,
			]).then((result) => {
				resolve({
					treeScrollTop: result[PREF.TREE_SCROLL_TOP.name] === undefined ? PREF.TREE_SCROLL_TOP.default : result[PREF.TREE_SCROLL_TOP.name],
					treeSelectedItemId: result[PREF.TREE_SELECTED_ITEM_ID.name] === undefined ? PREF.TREE_SELECTED_ITEM_ID.default : result[PREF.TREE_SELECTED_ITEM_ID.name],
					feedsFilter: result[PREF.FEEDS_FILTER.name] === undefined ? PREF.FEEDS_FILTER.default : result[PREF.FEEDS_FILTER.name],
				});
			});
		});
	}

	//////////////////////////////////////////////////////////////////////
	function restoreDefaults() {
		for(const p of Object.values(PREF)) {
			_setPreferenceValue(p, p.default);
		}
	}

	//////////////////////////////////////////////////////////////////////
	function resetCountersAndFlags() {
		const PREF_COUNTERS_FLAGS = [
			PREF.MSG_SHOW_COUNT_DROP_INSIDE_FOLDER,
			PREF.MSG_SHOW_COUNT_HOVER_FILTER_TEXT_BOX,
			PREF.MSG_SHOW_COUNT_REAPPLY_FILTER,
			PREF.POPUP_SHOW_COUNT_NOTEPAD_HELP,
			PREF.MSG_SHOW_COUNT_UNAUTHORIZED_FEED,
			PREF.NOTIFIED_FOR_NEW_VERSION_VALUE,
			PREF.NOTIFIED_ABOUT_PERMISSIONS,
			PREF.SHOW_FEED_MAX_ITEMS_MSG,
			PREF.MSG_SHOW_COUNT_READER_MODE_FAILED,
			PREF.SHOW_READER_MODE_FAILED_MSG,
		];
		for(let i=0, len=PREF_COUNTERS_FLAGS.length; i<len; ++i) {
			_setPreferenceValue(PREF_COUNTERS_FLAGS[i], PREF_COUNTERS_FLAGS[i].default);
		}
	}

	//////////////////////////////////////////////////////////////////////
	function _getPreferenceValue(pref) {
		return new Promise((resolve) => {
			m_localStorage.get(pref.name).then((result) => {
				resolve(result[pref.name] === undefined ? pref.default : result[pref.name]);
			});
		});
	}

	//////////////////////////////////////////////////////////////////////
	function _setPreferenceValue(pref, value) {
		return m_localStorage.set({ [pref.name]: value });
	}

	return {
		getOpenTreeFolders: getOpenTreeFolders,
		getTreeFeedsData: getTreeFeedsData,
		getIsExtensionInstalled: getIsExtensionInstalled,
		getTreeSelectedItemId: getTreeSelectedItemId,
		getTreeScrollTop: getTreeScrollTop,
		getSplitterTop: getSplitterTop,
		getDropInsideFolderShowMsgCount: getDropInsideFolderShowMsgCount,
		getFeedsFilter: getFeedsFilter,
		getAggressiveDiscoveryLevel: getAggressiveDiscoveryLevel,
		getMsgShowCountHoverFilterTextBox: getMsgShowCountHoverFilterTextBox,
		getMsgShowCountReapplyFilter: getMsgShowCountReapplyFilter,
		getNotepadDarkColorScheme: getNotepadDarkColorScheme,
		getPopupShowCountNotepadHelp: getPopupShowCountNotepadHelp,
		getMsgShowCountUnauthorizedFeed: getMsgShowCountUnauthorizedFeed,
		getNotifiedForNewVersionValue: getNotifiedForNewVersionValue,
		getNotifiedAboutPermissions: getNotifiedAboutPermissions,
		getShowFeedMaxItemsMsg: getShowFeedMaxItemsMsg,
		getFeedsWithParsingErrors: getFeedsWithParsingErrors,
		getMsgShowCountReaderModeFailed: getMsgShowCountReaderModeFailed,
		getShowReaderModeFailedMsg: getShowReaderModeFailedMsg,

		setOpenTreeFolders: setOpenTreeFolders,
		setTreeFeedsData: setTreeFeedsData,
		setIsExtensionInstalled: setIsExtensionInstalled,
		setTreeSelectedItemId: setTreeSelectedItemId,
		setTreeScrollTop: setTreeScrollTop,
		setSplitterTop: setSplitterTop,
		setDropInsideFolderShowMsgCount: setDropInsideFolderShowMsgCount,
		setFeedsFilter: setFeedsFilter,
		setAggressiveDiscoveryLevel: setAggressiveDiscoveryLevel,
		setMsgShowCountHoverFilterTextBox: setMsgShowCountHoverFilterTextBox,
		setMsgShowCountReapplyFilter: setMsgShowCountReapplyFilter,
		setNotepadDarkColorScheme: setNotepadDarkColorScheme,
		setPopupShowCountNotepadHelp: setPopupShowCountNotepadHelp,
		setMsgShowCountUnauthorizedFeed: setMsgShowCountUnauthorizedFeed,
		setNotifiedForNewVersionValue: setNotifiedForNewVersionValue,
		setNotifiedAboutPermissions: setNotifiedAboutPermissions,
		setShowFeedMaxItemsMsg: setShowFeedMaxItemsMsg,
		setFeedsWithParsingErrors: setFeedsWithParsingErrors,
		setMsgShowCountReaderModeFailed: setMsgShowCountReaderModeFailed,
		setShowReaderModeFailedMsg: setShowReaderModeFailedMsg,

		getTreeViewRestoreData: getTreeViewRestoreData,

		restoreDefaults: restoreDefaults,
		resetCountersAndFlags: resetCountersAndFlags,
	};
})();

/////////////////////////////////////////////////////////////////////////////////////////////
const prefs = (function() {

	// user preferences

	const FOLDER_CLICK_ACTION_VALUES = {
		singleClick: 0,
		doubleClick: 1,
	}

	const CLICK_OPENS_FEED_PREVIEW_VALUES = {
		openNo: 0,
		openTab: 1,
		openNewTab: 2,
	}

	const FEED_ITEM_OPEN_METHOD_VALUES = {
		openInTab: 0,
		openInNewTab: 1,
	}

	const MARK_FEED_PREVIEW_URLS_AS_VISITED_VALUES = {
		none: 0,
		all: 1,
		whenVisible: 2,
	}

	const PREF = Object.freeze({
		ROOT_FEEDS_FOLDER_ID:				{ name: "pref_rootFeedsFolderId",				default: Global.ROOT_FEEDS_FOLDER_ID_NOT_SET			},
		CHECK_FEEDS_ON_SB_OPEN:				{ name: "pref_checkFeedsOnSbOpen",				default: true											},
		CHECK_FEEDS_INTERVAL:				{ name: "pref_checkFeedsInterval",				default: "3600000"										},
		CHECK_FEEDS_WHEN_SB_CLOSED:			{ name: "pref_checkFeedsWhenSbClosed",			default: true											},
		CHECK_FEEDS_METHOD:					{ name: "pref_checkFeedsMethod",				default: "3;2000"										},
		FETCH_TIMEOUT:						{ name: "pref_fetchTimeout",					default: "60"											},
		BYPASS_CACHE:						{ name: "pref_bypassCache",						default: false											},
		SORT_FEED_ITEMS:					{ name: "pref_sortFeedItems",					default: true											},
		FOLDER_CLICK_ACTION:				{ name: "pref_folderClickAction",				default: FOLDER_CLICK_ACTION_VALUES.doubleClick			},
		CLICK_OPENS_FEED_PREVIEW:			{ name: "pref_clickOpensFeedPreview",			default: CLICK_OPENS_FEED_PREVIEW_VALUES.openNo			},
		FEED_ITEM_OPEN_METHOD:				{ name: "pref_feedItemOpenMethod",				default: FEED_ITEM_OPEN_METHOD_VALUES.openInTab			},
		SHOW_FEED_STATS:					{ name: "pref_showFeedStats",					default: true											},
		SHOW_FEED_ITEM_DESC:				{ name: "pref_showFeedItemDesc",				default: true											},
		FEED_ITEM_DESC_DELAY:				{ name: "pref_feedItemDescDelay",				default: 800											},
		SHOW_FEED_ITEM_DESC_ATTACH:			{ name: "pref_showFeedItemDescAttach",			default: false											},
		COLOR_FEED_ITEM_DESC_BACKGROUND:	{ name: "pref_colorFeedItemDescBk",				default: "#FFFDAC"										},
		COLOR_FEED_ITEM_DESC_TEXT:			{ name: "pref_colorFeedItemDescText",			default: "#000000"										},
		DETECT_FEEDS_IN_WEB_PAGE:			{ name: "pref_detectFeedsInWebPage",			default: true											},
		UI_DENSITY:							{ name: "pref_UIDensity",						default: "19;18"										},
		UI_LOCALE:							{ name: "pref_uiLocale", 						default: localization.defaultMode							},
		FONT_NAME:							{ name: "pref_fontName",						default: "(Browser Default)"							},
		FONT_SIZE_PERCENT:					{ name: "pref_fontSizePercent",					default: "100"											},
		COLOR_BACKGROUND:					{ name: "pref_colorBk",							default: "#F3F3F3"										},
		COLOR_DIALOG_BACKGROUND:			{ name: "pref_colorDlgBk",						default: "#E3E3E3"										},
		COLOR_SELECT:						{ name: "pref_colorSelect",						default: "#F3C8BA"										},
		COLOR_TEXT:							{ name: "pref_colorText",						default: "#000000"										},
		ICONS_COLOR:						{ name: "pref_iconsColor",						default: 0												},
		TREE_CTX_MNU_HIDDEN_ITEMS:			{ name: "pref_treeCtxMnuHiddenItems",			default: []												},
		LIST_CTX_MNU_HIDDEN_ITEMS:			{ name: "pref_listCtxMnuHiddenItems",			default: []												},
		INCREASE_UNVISITED_FONT_SIZE:		{ name: "pref_increaseUnvisitedFontSize",		default: false											},
		USE_CUSTOM_CSS_FEED_PREVIEW:		{ name: "pref_useCustomCSSFeedPreview",			default: false											},
		ANIMATED_SLIDE_DOWN_PANEL:			{ name: "pref_animatedSlideDownPanel",			default: true											},
		STRICT_RSS_CONTENT_TYPES:			{ name: "pref_strictRssContentTypes",			default: true											},
		MARK_FEED_PREVIEW_URLS_AS_VISITED:	{ name: "pref_markFeedPreviewUrlsAsVisited",	default: MARK_FEED_PREVIEW_URLS_AS_VISITED_VALUES.none	},
		SHOW_TRY_OPEN_LINK_IN_FEED_PREVIEW:	{ name: "pref_showTryOpenLinkInFeedPreview",	default: false											},
		SINGLE_BLOCK_MODE_IN_PREFS_PAGE:	{ name: "pref_singleBlockModeInPrefsPage",		default: false											},
		CUSTOM_CSS_SOURCE_HASH:				{ name: "pref_customCSSSourceHash",				default: ""												},
		CUSTOM_CSS_SOURCE:					{ name: "pref_customCSSSource",					default: ""												},
	});

	const OBSOLETE_PREF = Object.freeze({
		FONT_NAME:							{ name: "perf_fontName",						default: "(Browser Default)"							},	// typo in the name
		FONT_SIZE_PERCENT:					{ name: "perf_fontSizePercent",					default: "100"											},	// typo in the name
		IMAGE_SET:							{ name: "pref_imageSet",						default: 0												},	// replaced by ICONS_COLOR
	});

	const PREFS_BANNED_FROM_EXPORT = [
		PREF.ANIMATED_SLIDE_DOWN_PANEL.name,
		PREF.STRICT_RSS_CONTENT_TYPES.name,
		PREF.SINGLE_BLOCK_MODE_IN_PREFS_PAGE.name,
	];

	const m_localStorage = browser.storage.local;

	/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	function getRootFeedsFolderId()				{ return _getPreferenceValue(PREF.ROOT_FEEDS_FOLDER_ID); }
	function getCheckFeedsOnSbOpen()			{ return _getPreferenceValue(PREF.CHECK_FEEDS_ON_SB_OPEN); }
	function getCheckFeedsInterval()			{ return _getPreferenceValue(PREF.CHECK_FEEDS_INTERVAL); }
	function getCheckFeedsWhenSbClosed()		{ return _getPreferenceValue(PREF.CHECK_FEEDS_WHEN_SB_CLOSED); }
	function getCheckFeedsMethod()				{ return _getPreferenceValue(PREF.CHECK_FEEDS_METHOD); }
	function getFetchTimeout()					{ return _getPreferenceValue(PREF.FETCH_TIMEOUT); }
	function getBypassCache()					{ return _getPreferenceValue(PREF.BYPASS_CACHE); }
	function getSortFeedItems()					{ return _getPreferenceValue(PREF.SORT_FEED_ITEMS); }
	function getFolderClickAction()				{ return _getPreferenceValue(PREF.FOLDER_CLICK_ACTION); }
	function getClickOpensFeedPreview()			{ return _getPreferenceValue(PREF.CLICK_OPENS_FEED_PREVIEW); }
	function getFeedItemOpenMethod()			{ return _getPreferenceValue(PREF.FEED_ITEM_OPEN_METHOD); }
	function getShowFeedStats()					{ return _getPreferenceValue(PREF.SHOW_FEED_STATS); }
	function getShowFeedItemDesc()				{ return _getPreferenceValue(PREF.SHOW_FEED_ITEM_DESC); }
	function getFeedItemDescDelay()				{ return _getPreferenceValue(PREF.FEED_ITEM_DESC_DELAY); }
	function getShowFeedItemDescAttach()		{ return _getPreferenceValue(PREF.SHOW_FEED_ITEM_DESC_ATTACH); }
	function getColorFeedItemDescBackground()	{ return _getPreferenceValue(PREF.COLOR_FEED_ITEM_DESC_BACKGROUND); }
	function getColorFeedItemDescText()			{ return _getPreferenceValue(PREF.COLOR_FEED_ITEM_DESC_TEXT); }
	function getDetectFeedsInWebPage()			{ return _getPreferenceValue(PREF.DETECT_FEEDS_IN_WEB_PAGE); }
	function getUIDensity()						{ return _getPreferenceValue(PREF.UI_DENSITY); }
	function getUILocale()						{ return _getPreferenceValue(PREF.UI_LOCALE); }
	function getFontName()						{ return _getPreferenceValue(PREF.FONT_NAME); }
	function getFontSizePercent()				{ return _getPreferenceValue(PREF.FONT_SIZE_PERCENT); }
	function getColorBackground()				{ return _getPreferenceValue(PREF.COLOR_BACKGROUND); }
	function getColorDialogBackground()			{ return _getPreferenceValue(PREF.COLOR_DIALOG_BACKGROUND); }
	function getColorSelect()					{ return _getPreferenceValue(PREF.COLOR_SELECT); }
	function getColorText()						{ return _getPreferenceValue(PREF.COLOR_TEXT); }
	function getIconsColor()					{ return _getPreferenceValue(PREF.ICONS_COLOR); }
	function getTreeCtxMnuHiddenItems()			{ return _getPreferenceValue(PREF.TREE_CTX_MNU_HIDDEN_ITEMS); }
	function getListCtxMnuHiddenItems()			{ return _getPreferenceValue(PREF.LIST_CTX_MNU_HIDDEN_ITEMS); }
	function getIncreaseUnvisitedFontSize()		{ return _getPreferenceValue(PREF.INCREASE_UNVISITED_FONT_SIZE); }
	function getUseCustomCSSFeedPreview()		{ return _getPreferenceValue(PREF.USE_CUSTOM_CSS_FEED_PREVIEW); }
	function getAnimatedSlideDownPanel()		{ return _getPreferenceValue(PREF.ANIMATED_SLIDE_DOWN_PANEL); }
	function getStrictRssContentTypes()			{ return _getPreferenceValue(PREF.STRICT_RSS_CONTENT_TYPES); }
	function getMarkFeedPreviewUrlsAsVisited()	{ return _getPreferenceValue(PREF.MARK_FEED_PREVIEW_URLS_AS_VISITED); }
	function getShowTryOpenLinkInFeedPreview()	{ return _getPreferenceValue(PREF.SHOW_TRY_OPEN_LINK_IN_FEED_PREVIEW); }
	function getSingleBlockModeInPrefsPage()	{ return _getPreferenceValue(PREF.SINGLE_BLOCK_MODE_IN_PREFS_PAGE); }
	function getCustomCSSSourceHash()			{ return _getPreferenceValue(PREF.CUSTOM_CSS_SOURCE_HASH); }
	function getCustomCSSSource()				{ return _getPreferenceValue(PREF.CUSTOM_CSS_SOURCE); }

	/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
	function setRootFeedsFolderId(value)			{ return _setPreferenceValue(PREF.ROOT_FEEDS_FOLDER_ID, value); }
	function setCheckFeedsOnSbOpen(value)			{ return _setPreferenceValue(PREF.CHECK_FEEDS_ON_SB_OPEN, value); }
	function setCheckFeedsInterval(value)			{ return _setPreferenceValue(PREF.CHECK_FEEDS_INTERVAL, value); }
	function setCheckFeedsWhenSbClosed(value)		{ return _setPreferenceValue(PREF.CHECK_FEEDS_WHEN_SB_CLOSED, value); }
	function setCheckFeedsMethod(value)				{ return _setPreferenceValue(PREF.CHECK_FEEDS_METHOD, value); }
	function setFetchTimeout(value)					{ return _setPreferenceValue(PREF.FETCH_TIMEOUT, value); }
	function setBypassCache(value)					{ return _setPreferenceValue(PREF.BYPASS_CACHE, value); }
	function setSortFeedItems(value)				{ return _setPreferenceValue(PREF.SORT_FEED_ITEMS, value); }
	function setFolderClickAction(value)			{ return _setPreferenceValue(PREF.FOLDER_CLICK_ACTION, value); }
	function setClickOpensFeedPreview(value)		{ return _setPreferenceValue(PREF.CLICK_OPENS_FEED_PREVIEW, value); }
	function setFeedItemOpenMethod(value)			{ return _setPreferenceValue(PREF.FEED_ITEM_OPEN_METHOD, value); }
	function setShowFeedStats(value)				{ return _setPreferenceValue(PREF.SHOW_FEED_STATS, value); }
	function setShowFeedItemDesc(value)				{ return _setPreferenceValue(PREF.SHOW_FEED_ITEM_DESC, value); }
	function setFeedItemDescDelay(value)			{ return _setPreferenceValue(PREF.FEED_ITEM_DESC_DELAY, value); }
	function setShowFeedItemDescAttach(value)		{ return _setPreferenceValue(PREF.SHOW_FEED_ITEM_DESC_ATTACH, value); }
	function setColorFeedItemDescBackground(value)	{ return _setPreferenceValue(PREF.COLOR_FEED_ITEM_DESC_BACKGROUND, value); }
	function setColorFeedItemDescText(value)		{ return _setPreferenceValue(PREF.COLOR_FEED_ITEM_DESC_TEXT, value); }
	function setDetectFeedsInWebPage(value)			{ return _setPreferenceValue(PREF.DETECT_FEEDS_IN_WEB_PAGE, value); }
	function setUIDensity(value)					{ return _setPreferenceValue(PREF.UI_DENSITY, value); }
	function setUILocale(value)					{ return _setPreferenceValue(PREF.UI_LOCALE, value); }
	function setFontName(value)						{ return _setPreferenceValue(PREF.FONT_NAME, value); }
	function setFontSizePercent(value)				{ return _setPreferenceValue(PREF.FONT_SIZE_PERCENT, value); }
	function setColorBackground(value)				{ return _setPreferenceValue(PREF.COLOR_BACKGROUND, value); }
	function setColorDialogBackground(value)		{ return _setPreferenceValue(PREF.COLOR_DIALOG_BACKGROUND, value); }
	function setColorSelect(value)					{ return _setPreferenceValue(PREF.COLOR_SELECT, value); }
	function setColorText(value)					{ return _setPreferenceValue(PREF.COLOR_TEXT, value); }
	function setIconsColor(value)					{ return _setPreferenceValue(PREF.ICONS_COLOR, value); }
	function setTreeCtxMnuHiddenItems(value)		{ return _setPreferenceValue(PREF.TREE_CTX_MNU_HIDDEN_ITEMS, value); }
	function setListCtxMnuHiddenItems(value)		{ return _setPreferenceValue(PREF.LIST_CTX_MNU_HIDDEN_ITEMS, value); }
	function setIncreaseUnvisitedFontSize(value)	{ return _setPreferenceValue(PREF.INCREASE_UNVISITED_FONT_SIZE, value); }
	function setUseCustomCSSFeedPreview(value)		{ return _setPreferenceValue(PREF.USE_CUSTOM_CSS_FEED_PREVIEW, value); }
	function setAnimatedSlideDownPanel(value)		{ return _setPreferenceValue(PREF.ANIMATED_SLIDE_DOWN_PANEL, value); }
	function setStrictRssContentTypes(value)		{ return _setPreferenceValue(PREF.STRICT_RSS_CONTENT_TYPES, value); }
	function setMarkFeedPreviewUrlsAsVisited(value)	{ return _setPreferenceValue(PREF.MARK_FEED_PREVIEW_URLS_AS_VISITED, value); }
	function setShowTryOpenLinkInFeedPreview(value)	{ return _setPreferenceValue(PREF.SHOW_TRY_OPEN_LINK_IN_FEED_PREVIEW, value); }
	function setSingleBlockModeInPrefsPage(value)	{ return _setPreferenceValue(PREF.SINGLE_BLOCK_MODE_IN_PREFS_PAGE, value); }
	function setCustomCSSSource(value) {
		return new Promise(async (resolve) => {

			await _setPreferenceValue(PREF.CUSTOM_CSS_SOURCE, value);

			// This value is set only here and only if PREF_CUSTOM_CSS_SOURCE has content.
			// This hash is also an indicator to the existence of a css source. Therefore when there is no source the hash will be empty.
			if(!!value && value.length > 0) {
				let hash = await slUtil.hashCode(value);
				await _setPreferenceValue(PREF.CUSTOM_CSS_SOURCE_HASH, hash);
			} else {
				await _setPreferenceValue(PREF.CUSTOM_CSS_SOURCE_HASH, PREF.CUSTOM_CSS_SOURCE_HASH.default);
			}
			resolve();
		});
	}

	//////////////////////////////////////////////////////////////////////
	function getAllPreferences() {
		return new Promise(async (resolve) => {
			let objPrefs = _getAllPreferencesForExport();
			for(const prefName of Object.keys(objPrefs)) {
				objPrefs[prefName] = await _getPreferenceValue({ name: prefName, default: objPrefs[prefName] });
			}
			resolve(objPrefs);
		});
	}

	//////////////////////////////////////////////////////////////////////
	function setAllPreferences(objPrefs) {
		return new Promise(async (resolve) => {
			let existingPrefs = _getAllPreferencesForExport();
			for(const prefName of Object.keys(objPrefs)) {
				if(existingPrefs.hasOwnProperty(prefName)) {
					await _setPreferenceValue({ name: prefName }, objPrefs[prefName]);
				}
			}
			resolve();
		});
	}

	//////////////////////////////////////////////////////////////////////
	function restoreDefaults() {
		for(const p of Object.values(PREF)) {
			_setPreferenceValue(p, p.default);
		}
		return _getAllPreferencesObject(true);
	}

	//////////////////////////////////////////////////////////////////////
	function handleObsoletePreferences() {
		_handleObsoletePreference(OBSOLETE_PREF.FONT_NAME).then(value => setFontName(value) ).catch(() => {});					// replaced due to typo in the storage key name
		_handleObsoletePreference(OBSOLETE_PREF.FONT_SIZE_PERCENT).then(value => setFontSizePercent(value) ).catch(() => {});	// replaced due to typo in the storage key name
		_handleObsoletePreference(OBSOLETE_PREF.IMAGE_SET).then(value => setIconsColor(value) ).catch(() => {});				// replaced by ICONS_COLOR
	}

	//////////////////////////////////////////////////////////////////////
	async function _handleObsoletePreference(pref) {
		const result = await m_localStorage.get(pref.name);
		if(result[pref.name] !== undefined) {
			const value = await _getPreferenceValue(pref);
			m_localStorage.remove(pref.name);
			return value;
		}
		throw new Error();		// exit with error to do nothing if obsolete preference is not found
	}

	//////////////////////////////////////////////////////////////////////
	function _getPreferenceValue(pref) {
		return new Promise((resolve) => {
			m_localStorage.get(pref.name).then((result) => {
				resolve(result[pref.name] === undefined ? pref.default : result[pref.name]);
			});
		});
	}

	//////////////////////////////////////////////////////////////////////
	function _setPreferenceValue(pref, value) {
		return m_localStorage.set({ [pref.name]: value });
	}

	//////////////////////////////////////////////////////////////////////
	function _getAllPreferencesForExport() {
		let obj = _getAllPreferencesObject(false);
		for(let i=0, len=PREFS_BANNED_FROM_EXPORT.length; i<len; i++) {
			delete obj[PREFS_BANNED_FROM_EXPORT[i]];
		}
		return obj;
	}

	//////////////////////////////////////////////////////////////////////
	function _getAllPreferencesObject(trimKeyNamePrefix = false) {
		const obj = {};
		for(const p of Object.values(PREF)) {
			if(trimKeyNamePrefix) {
				obj[p.name.replace(/^pref_/, "")] = p.default;
			} else {
				obj[p.name] = p.default;
			}
		}
		return obj;
	}

	return {
		FOLDER_CLICK_ACTION_VALUES: FOLDER_CLICK_ACTION_VALUES,
		CLICK_OPENS_FEED_PREVIEW_VALUES: CLICK_OPENS_FEED_PREVIEW_VALUES,
		FEED_ITEM_OPEN_METHOD_VALUES: FEED_ITEM_OPEN_METHOD_VALUES,
		MARK_FEED_PREVIEW_URLS_AS_VISITED_VALUES: MARK_FEED_PREVIEW_URLS_AS_VISITED_VALUES,

		DEFAULTS: _getAllPreferencesObject(true),

		getRootFeedsFolderId: getRootFeedsFolderId,
		getCheckFeedsOnSbOpen: getCheckFeedsOnSbOpen,
		getCheckFeedsInterval: getCheckFeedsInterval,
		getCheckFeedsWhenSbClosed: getCheckFeedsWhenSbClosed,
		getCheckFeedsMethod: getCheckFeedsMethod,
		getFetchTimeout: getFetchTimeout,
		getBypassCache: getBypassCache,
		getSortFeedItems: getSortFeedItems,
		getFolderClickAction: getFolderClickAction,
		getClickOpensFeedPreview: getClickOpensFeedPreview,
		getFeedItemOpenMethod: getFeedItemOpenMethod,
		getShowFeedStats: getShowFeedStats,
		getShowFeedItemDesc: getShowFeedItemDesc,
		getFeedItemDescDelay: getFeedItemDescDelay,
		getShowFeedItemDescAttach: getShowFeedItemDescAttach,
		getColorFeedItemDescBackground: getColorFeedItemDescBackground,
		getColorFeedItemDescText: getColorFeedItemDescText,
		getDetectFeedsInWebPage: getDetectFeedsInWebPage,
		getUIDensity: getUIDensity,
		getUILocale: getUILocale,
		getFontName: getFontName,
		getFontSizePercent: getFontSizePercent,
		getColorBackground: getColorBackground,
		getColorDialogBackground: getColorDialogBackground,
		getColorSelect: getColorSelect,
		getColorText: getColorText,
		getIconsColor: getIconsColor,
		getTreeCtxMnuHiddenItems: getTreeCtxMnuHiddenItems,
		getListCtxMnuHiddenItems: getListCtxMnuHiddenItems,
		getIncreaseUnvisitedFontSize: getIncreaseUnvisitedFontSize,
		getUseCustomCSSFeedPreview: getUseCustomCSSFeedPreview,
		getAnimatedSlideDownPanel: getAnimatedSlideDownPanel,
		getStrictRssContentTypes: getStrictRssContentTypes,
		getMarkFeedPreviewUrlsAsVisited: getMarkFeedPreviewUrlsAsVisited,
		getShowTryOpenLinkInFeedPreview: getShowTryOpenLinkInFeedPreview,
		getSingleBlockModeInPrefsPage: getSingleBlockModeInPrefsPage,
		getCustomCSSSourceHash: getCustomCSSSourceHash,
		getCustomCSSSource: getCustomCSSSource,

		setRootFeedsFolderId: setRootFeedsFolderId,
		setCheckFeedsOnSbOpen: setCheckFeedsOnSbOpen,
		setCheckFeedsInterval: setCheckFeedsInterval,
		setCheckFeedsWhenSbClosed: setCheckFeedsWhenSbClosed,
		setCheckFeedsMethod: setCheckFeedsMethod,
		setFetchTimeout: setFetchTimeout,
		setBypassCache: setBypassCache,
		setSortFeedItems: setSortFeedItems,
		setFolderClickAction: setFolderClickAction,
		setClickOpensFeedPreview: setClickOpensFeedPreview,
		setFeedItemOpenMethod: setFeedItemOpenMethod,
		setShowFeedStats: setShowFeedStats,
		setShowFeedItemDesc: setShowFeedItemDesc,
		setFeedItemDescDelay: setFeedItemDescDelay,
		setShowFeedItemDescAttach: setShowFeedItemDescAttach,
		setColorFeedItemDescBackground: setColorFeedItemDescBackground,
		setColorFeedItemDescText: setColorFeedItemDescText,
		setDetectFeedsInWebPage: setDetectFeedsInWebPage,
		setUIDensity: setUIDensity,
		setUILocale: setUILocale,
		setFontName: setFontName,
		setFontSizePercent: setFontSizePercent,
		setColorBackground: setColorBackground,
		setColorDialogBackground: setColorDialogBackground,
		setColorSelect: setColorSelect,
		setColorText: setColorText,
		setIconsColor: setIconsColor,
		setTreeCtxMnuHiddenItems: setTreeCtxMnuHiddenItems,
		setListCtxMnuHiddenItems: setListCtxMnuHiddenItems,
		setIncreaseUnvisitedFontSize: setIncreaseUnvisitedFontSize,
		setUseCustomCSSFeedPreview: setUseCustomCSSFeedPreview,
		setAnimatedSlideDownPanel: setAnimatedSlideDownPanel,
		setStrictRssContentTypes: setStrictRssContentTypes,
		setMarkFeedPreviewUrlsAsVisited: setMarkFeedPreviewUrlsAsVisited,
		setShowTryOpenLinkInFeedPreview: setShowTryOpenLinkInFeedPreview,
		setSingleBlockModeInPrefsPage: setSingleBlockModeInPrefsPage,
		setCustomCSSSource: setCustomCSSSource,

		getAllPreferences: getAllPreferences,
		setAllPreferences: setAllPreferences,

		restoreDefaults: restoreDefaults,

		handleObsoletePreferences: handleObsoletePreferences,
	}
})();

/////////////////////////////////////////////////////////////////////////////////////////////
const contentHandler = (function() {

	////////////////////////////////////////////////////////////////////////////////////
	async function queryInjectedContent(tabId) {
		try {
			let response = await browser.tabs.sendMessage(tabId, { id: Global.MSG_ID_QUERY_INJECTED_CONTENT });
			return (response.reply === "YES");
		} catch {
			return false;
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function injectContentScripts(tabId) {

		await browser.scripting.executeScript({
			injectImmediately: false,
			target: { tabId: tabId },
			files: [
				"/shared/content.js",
			],
		});

		// Pass only the required message IDs to the content script.
		// Avoids the need to inject the entire common.js into the content script context
		const MessageIdsUsedByContent = {
			MSG_ID_QUERY_INJECTED_CONTENT:		Global.MSG_ID_QUERY_INJECTED_CONTENT,
			MSG_ID_SET_CONFIRMED_PAGE_FEEDS: 	Global.MSG_ID_SET_CONFIRMED_PAGE_FEEDS,
			MSG_ID_GET_CONFIRMED_PAGE_FEEDS: 	Global.MSG_ID_GET_CONFIRMED_PAGE_FEEDS,
			MSG_ID_GET_PAGE_DATA:				Global.MSG_ID_GET_PAGE_DATA,
			MSG_ID_UPDATE_POPUP_DISPLAY:		Global.MSG_ID_UPDATE_POPUP_DISPLAY,
		};

		await browser.scripting.executeScript({
			injectImmediately: false,
			target: { tabId: tabId },
			args: [ MessageIdsUsedByContent ],
			func: (messageIds) => {
				const obj = new Content(messageIds);
			},
		});

		return {};
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getPageData(tabId) {

		return new Promise(async (resolve, reject) => {

			try {

				if( !(await queryInjectedContent(tabId)) ) {
					await injectContentScripts(tabId);			// Inject only if not already injected
				}

				let response = await browser.tabs.sendMessage(tabId, { id: Global.MSG_ID_GET_PAGE_DATA });
				if(response.hasOwnProperty("pageData")) {
					resolve(response.pageData);
				} else {
					reject(new Error("Not a pageData object."));
				}

			} catch (error) {
				reject(error);
			}
		});
	}

	return {
		getPageData: getPageData,
	};
})();

/////////////////////////////////////////////////////////////////////////////////////////////
const slUtil = (function() {

	const REGEX_SEP_ZULU = /\s+Z$/;																			// Zulu is seperated by white spaces
	const REGEX_EURO_FMT = /^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}:\d{1,2}:\d{1,2})$/;						// Euro format 'dd/mm/yyyy hh:MM:ss'
	const REGEX_ISO_DD_MM = /^([12]\d{3})-(1[3-9]|[23]\d)-(0[1-9]|1[0-2])(T\d{2}:\d{2}:\d{2}[\.\d+-:Z]*)$/;	// Bad ISO format 'yyyy-dd-mmThh:MM:ss'

	let m_savedScrollbarWidth = -1;
	let m_mozExtensionOrigin = "";
	let	m_mozExtensionExecutionPath = "";
	let m_mimeTypeIcons = null;

	////////////////////////////////////////////////////////////////////////////////////
	function randomInteger(min = 1, max = 100) {
		return Math.floor(Math.random() * (max - min + 1) + min);
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function disableElementTree(elm, value, blur = false, tags = undefined) {

		for (let i=0, len=elm.children.length; i<len; i++) {
			disableElementTree(elm.children[i], value, blur, tags);
		}

		let hasTabIndex = elm.hasAttribute("tabindex");

		if(tags === undefined || tags.includes(elm.tagName) || hasTabIndex) {

			if(elm.slHasAttributeTabIndex === undefined) {
				elm.slHasAttributeTabIndex = hasTabIndex;
				elm.slTabIndexOrgValue = elm.tabIndex;
			}

			if (value === true) {
				if(elm.disabled !== undefined) elm.disabled = true;
				elm.tabIndex = -1;
				elm.setAttribute("disabled", "");
				elm.classList.add("disabled");
				if(blur) elm.classList.add("disabledBlur");
			} else {
				if(elm.disabled !== undefined) elm.disabled = false;
				if(elm.slHasAttributeTabIndex) {
					elm.tabIndex = elm.slTabIndexOrgValue;
				} else {
					elm.removeAttribute("tabindex");
				}
				elm.removeAttribute("disabled");
				elm.classList.remove("disabled", "disabledBlur");
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function writeTextToClipboard(text) {
		navigator.clipboard.writeText(text).catch((error) => console.log("[Sage-Like]", "navigator.clipboard.writeText()", error) );
	}

	////////////////////////////////////////////////////////////////////////////////////
	function readTextFromClipboard() {
		return new Promise((resolve, reject) => {
			navigator.clipboard.readText().then((text) => {
				resolve(text);
			}).catch((error) => {
				console.log("[Sage-Like]", "navigator.clipboard.readText()", error);
				reject(new Error(i18n("js_commonUtilClipboardReadError")));
			});
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function addUrlToBrowserHistory(url, title) {

		let details = {
			url: url,
			title: "[sage-like] " + title.replace(/^[0-9]+\. /, ""),
		};

		return browser.history.addUrl(details);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function deleteUrlFromBrowserHistory(url) {

		return browser.history.deleteUrl( { url: url });
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getScrollbarWidth() {

		if(m_savedScrollbarWidth === -1) {

			let inner = document.createElement("p");
			inner.style.width = "100%";
			inner.style.height = "200px";

			let outer = document.createElement("div");
			outer.style.position = "absolute";
			outer.style.top = "0px";
			outer.style.left = "0px";
			outer.style.visibility = "hidden";
			outer.style.width = "200px";
			outer.style.height = "150px";
			outer.style.overflow = "hidden";
			outer.appendChild(inner);

			document.body.appendChild(outer);
			let w1 = inner.offsetWidth;
			outer.style.overflow = "scroll";
			let w2 = inner.offsetWidth;
			if (w1 == w2) w2 = outer.clientWidth;

			document.body.removeChild(outer);

			m_savedScrollbarWidth = (w1 - w2);
		}
		return m_savedScrollbarWidth;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function hasHScroll(elm) {
		return (elm.clientWidth < elm.scrollWidth);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function hasVScroll(elm) {
		return (elm.clientHeight < elm.scrollHeight);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isContentOverflowing(elm) {
		return ((elm.offsetWidth - 1) < elm.scrollWidth);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function hashCode(str) {
		return new Promise((resolve) => {
			crypto.subtle.digest("SHA-256", (new TextEncoder()).encode(str)).then((hashBuffer) => {
				resolve((Array.from(new Uint8Array(hashBuffer))).map(b => b.toString(16).padStart(2, '0')).join(''));
			});
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function asSafeNumericDate(value) {

		if(typeof(value) === "string") {		// value could be a string

			let safeDate = Date.parse(value);

			if(!isNaN(safeDate)) {
				return safeDate;
			}

			// try harder
			safeDate = Date.parse( value.replace(REGEX_SEP_ZULU, "Z")					// If Zulu is seperated, remove separating spaces.
										.replace(REGEX_EURO_FMT, "$3-$2-$1T$4")			// If Euro format 'dd/mm/yyyy hh:MM:ss', modify to 'yyyy-mm-ddThh:MM:ss'.
										.replace(REGEX_ISO_DD_MM, "$1-$3-$2$4")			// If bad ISO format 'yyyy-dd-mmThh:MM:ss', modify to 'yyyy-mm-ddThh:MM:ss'.
										.replace(" at ", ", ") );						// If long format includes 'at' before 'hh:mm', modify to 'DDDDD, dd MMMMM yyyy, hh:mm'.

			return isNaN(safeDate) ? Global.DEFAULT_VALUE_OF_DATE : safeDate;

		} else {

			let safeDate = new Date(value);
			return isNaN(safeDate) ? Global.DEFAULT_VALUE_OF_DATE : safeDate.getTime();
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function sleep(ms) {
		return new Promise(r => setTimeout(r, ms));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function calcMillisecondTillNextTime(timeValue) {

		let parts = timeValue.split(":");
		let now = new Date();
		let theDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), parts[0], parts[1], 0, 0);

		let diff = theDate.getTime() - now.getTime();

		if(diff < 0) {
			// date in the past
			theDate.setDate(theDate.getDate() + 1);
			diff = theDate.getTime() - now.getTime();
		}
		return diff;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isElementInViewport(elm, viewElement) {
		let rect = elm.getBoundingClientRect();
		let viewRect = viewElement.getBoundingClientRect();

		//console.dir(rect);
		//console.dir(viewRect);

		let inViewport = (rect.top >= viewRect.top &&
			rect.left >= viewRect.left &&
			rect.bottom <= (viewRect.height + viewRect.top) &&
			rect.right <= (viewRect.width + viewRect.left))

		let fromTop = rect.top < viewRect.top;
		let fromBottom = rect.bottom > (viewRect.height + viewRect.top);

		return {
			inViewport: inViewport,
			fromTop: fromTop,
			fromBottom: fromBottom,
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function scrollIntoViewIfNeeded(elm, docElement, scrollBehavior = "smooth") {
		let result = isElementInViewport(elm, docElement);

		//console.log("[Sage-Like]", elm.title, result);

		if(!result.inViewport) {
			elm.scrollIntoView({
				behavior: scrollBehavior,
				block: "nearest", //(result.fromTop ? "start" : "end"),
				inline: "nearest",
			});
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function numberOfVItemsInViewport(elm, elmViewport) {

		let rectElm = elm.getBoundingClientRect();
		let rectView = elmViewport.getBoundingClientRect();

		return parseInt(rectView.height / rectElm.height);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function bookmarksFoldersAsCollection() {

		return new Promise((resolve, reject) => {

			let bmFolders = {};
			let collectFolders = function (bmFolders, bookmark) {
				if (bookmark.type === "folder") {
					bmFolders[bookmark.id] = { id: bookmark.id, title: bookmark.title };
					for(let i=0, len=bookmark.children.length; i<len; ++i) {
						collectFolders(bmFolders, bookmark.children[i]);
					}
				}
			};

			prefs.getRootFeedsFolderId().then((folderId) => {

				if (folderId === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET) {
					return reject("Root feeds folder id not set (bookmarksFoldersAsCollection)");
				}

				browser.bookmarks.getSubTree(folderId).then((bookmarks) => {
					collectFolders(bmFolders, bookmarks[0]);
					resolve(bmFolders);
				}).catch((error) => reject(error));
			}).catch((error) => reject(error));
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function bookmarksFeedsAsCollection(asArray) {

		return new Promise((resolve, reject) => {

			let bmFeeds = asArray ? [] : {};
			let collectFeeds = function (bmFeeds, bookmark) {
				if (bookmark.type === "folder") {
					for(let i=0, len=bookmark.children.length; i<len; ++i) {
						collectFeeds(bmFeeds, bookmark.children[i]);
					}
				} else if (bookmark.type === "bookmark") {
					if(asArray) {
						bmFeeds.push({ id: bookmark.id, url: bookmark.url });
					} else {
						bmFeeds[bookmark.id] = { id: bookmark.id, url: bookmark.url };
					}
				}
			};

			prefs.getRootFeedsFolderId().then((folderId) => {

				if (folderId === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET) {
					return reject("Root feeds folder id not set (bookmarksFeedsAsCollection)");
				}

				browser.bookmarks.getSubTree(folderId).then((bookmarks) => {
					collectFeeds(bmFeeds, bookmarks[0]);
					resolve(bmFeeds);
				}).catch((error) => reject(error));
			}).catch((error) => reject(error));
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function bookmarksFeedUrlsAsCollection() {

		return new Promise((resolve, reject) => {

			let bmUrls = {};
			let collectUrls = function (bmUrls, bookmark) {
				if (bookmark.type === "folder") {
					for(let i=0, len=bookmark.children.length; i<len; ++i) {
						collectUrls(bmUrls, bookmark.children[i]);
					}
				} else if (bookmark.type === "bookmark") {
					bmUrls[bookmark.url] = 1;
				}
			};

			prefs.getRootFeedsFolderId().then((folderId) => {

				if (folderId === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET) {
					return reject("Root feeds folder id not set (bookmarksFeedUrlsAsCollection)");
				}

				browser.bookmarks.getSubTree(folderId).then((bookmarks) => {
					collectUrls(bmUrls, bookmarks[0]);
					resolve(bmUrls);
				}).catch((error) => reject(error));
			}).catch((error) => reject(error));
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function bookmarksSubTreeFeedIdsAsArray(folderId) {

		return new Promise((resolve, reject) => {

			let bmFeeds = [];
			let collectFeeds = function (bmFeeds, bookmark) {
				if (bookmark.type === "folder") {
					for(let i=0, len=bookmark.children.length; i<len; ++i) {
						collectFeeds(bmFeeds, bookmark.children[i]);
					}
				} else if (bookmark.type === "bookmark") {
					bmFeeds.push(bookmark.id);
				}
			};

			browser.bookmarks.getSubTree(folderId).then((bookmarks) => {
				collectFeeds(bmFeeds, bookmarks[0]);
				resolve(bmFeeds);
			}).catch((error) => reject(error));
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isDescendantOfRoot(bookmarkIds) {

		return new Promise((resolve, reject) => {

			let isDescendant = false;
			const setBookmarkIds = new Set(bookmarkIds); // For faster lookup
			const isChildDescendant = (bookmark) => {
				if (setBookmarkIds.has(bookmark.id))  {
					isDescendant = true;
					return;
				} else {
					if (bookmark.type === "folder") {
						for (let child of bookmark.children) {
							isChildDescendant(child);
						}
					}
				}
			};

			prefs.getRootFeedsFolderId().then((folderId) => {

				if (folderId === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET) {
					return reject("Root feeds folder id not set (isDescendantOfRoot)");
				}

				// if the feeds folder itself was modified
				if (setBookmarkIds.has(folderId)) {
					return resolve(true);
				}

				browser.bookmarks.getSubTree(folderId).then((bookmarks) => {
					isChildDescendant(bookmarks[0]);
					resolve(isDescendant);
				}).catch((error) => reject(error));
			}).catch((error) => reject(error));
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function replaceMozExtensionOriginURL(url, base) {

		if(m_mozExtensionOrigin === "") {
			m_mozExtensionOrigin = browser.runtime.getURL("");
			m_mozExtensionExecutionPath = (new URL((new URL(document.URL)).pathname, m_mozExtensionOrigin)).toString();
			m_mozExtensionExecutionPath = m_mozExtensionExecutionPath.substring(0, m_mozExtensionExecutionPath.lastIndexOf("/")+1);
		}

		try {
			if(url.startsWith(m_mozExtensionExecutionPath)) {
				return new URL(url.replace(m_mozExtensionExecutionPath, ""), base);
			} else if(url.startsWith(m_mozExtensionOrigin)) {
				return new URL(url.replace(m_mozExtensionOrigin, ""), base);
			} else if(url.startsWith("moz-extension:")) {
				return new URL(url.replace("moz-extension:", (new URL(base)).protocol));
			}
			return new URL(url);
		} catch (error) {
			return null;	// URL is not valid
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function invertColor(color) {

		let c = color.replace(/^#/, "");

		// convert to integer and invert bytes
		c = 0xFFFFFF ^ parseInt(c, 16);

		return "#" + (("000000" + c.toString(16)).slice(-6));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function contrastColor(color) {

		let c = color.replace(/^#/, "");

		let r = parseInt(c.substring(0, 2), 16);
		let g = parseInt(c.substring(2, 4), 16);
		let b = parseInt(c.substring(4, 6), 16);

		/// World Wide Web Consortium (W3C) standard formula for
		// calculating the perceived brightness of a color
		let brightness = (r * 299 + g * 587 + b * 114) / 1000;

		return (brightness < 123) ? "#ffffff" : "#000000";
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getElementViewportRect(elm, innerWidth, innerHeight) {

		const RECT = elm.getBoundingClientRect();

		let vpRect = { left: 0, top: 0, width: 0, height: 0 };

		vpRect.left = parseInt(RECT.left < 0 ? 0 : Math.min(RECT.left, innerWidth));
		vpRect.top = parseInt(RECT.top < 0 ? 0 : Math.min(RECT.top, innerHeight));

		vpRect.width = parseInt(RECT.right <= 0 ? 0 : (RECT.left < 0 ? RECT.right : Math.min(RECT.width, Math.max(innerWidth - RECT.left, 0))));
		vpRect.height = parseInt(RECT.bottom <= 0 ? 0 : (RECT.top < 0 ? RECT.bottom : Math.min(RECT.height, Math.max(innerHeight - RECT.top, 0))));

		// private cases where the element (usualy html & body) is large as the innerSpace and its starting point is negative (scrolled)
		if (RECT.left < 0 && (RECT.right + Math.abs(RECT.left) === innerWidth)) {
			vpRect.width = innerWidth;
		}
		if (RECT.top < 0 && (RECT.bottom + Math.abs(RECT.top) === innerHeight)) {
			vpRect.height = innerHeight;
		}

		return vpRect;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getHScrollWidth() {
		return (document.body.scrollWidth > (window.innerWidth - getVScrollWidthHScrollIgnored()) ? getScrollbarWidth() : 0);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getVScrollWidth() {
		return (document.body.scrollHeight > (window.innerHeight - getHScrollWidthVScrollIgnored()) ? getScrollbarWidth() : 0);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getHScrollWidthVScrollIgnored() {
		return (document.body.scrollWidth > window.innerWidth ? getScrollbarWidth() : 0);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getVScrollWidthHScrollIgnored() {
		return (document.body.scrollHeight > window.innerHeight ? getScrollbarWidth() : 0);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getQueryStringValue(field) {
		return getURLQueryStringValue(window.location.toString(), field);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getURLQueryStringValue(url, field) {
		let reg = new RegExp("[?&]" + field + "=([^&#]*)", "i");
		let value = reg.exec(url);
		return value ? decodeURIComponent(value[1]) : null;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getBrowserVersion() {
		return new Promise((resolve) => {
			browser.runtime.getBrowserInfo().then((result) => {
				resolve(result.version);
			});
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getParkedTabUrl(url, title) {
		return browser.runtime.getURL("/parkedTab/parked.html?prkTitle=" + encodeURIComponent(title) + "&prkUrl=" + encodeURIComponent(url));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getFeedPreviewUrlPrefix() {
		return browser.runtime.getURL("/feedPreview/feedPreview.html?urlFeed=");
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getFeedPreviewUrl(url, source = Global.FEED_PREVIEW_REQ_SOURCE.NONE) {
		return (getFeedPreviewUrlPrefix() + encodeURIComponent(url) + "&src=" + encodeURIComponent(source));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isRegExpValid(pattern, flags) {
		try {
			new RegExp(pattern, flags);
			return true;
		} catch (error) {
			return false;
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function validURL(url, objRetErr) {
		try {
			let oUrl = new URL(url);
			if( !!(oUrl.protocol.match(/^(https?|ftp|file):$/i)) ) return oUrl;
			throw new Error("Unsupported URL protocol");
		} catch (error) {
			if(typeof(objRetErr) === "object") objRetErr.error = error;
			return null;
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function validRelativeURL(url, base, objRetErr) {
		try {
			let oUrl = new URL(url, base);
			if( !!(oUrl.protocol.match(/^(https?|ftp|file):$/i)) ) return oUrl;
			throw new Error("Unsupported URL protocol");
		} catch (error) {
			if(typeof(objRetErr) === "object") objRetErr.error = error;
			return null;
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function incognitoErrorMessage(nativeError) {
		if(!!(nativeError.toString().match(/\bpermission for incognito mode\b/))) {
			return i18n("js_commonUtilIncognitoErrorIntro") +
					"<ol style='margin-top:5px;padding-inline-start:30px;'>" +
						`<li>${i18n("js_commonUtilIncognitoErrorStep1")}</li>` +
						`<li>${i18n("js_commonUtilIncognitoErrorStep2")}</li>` +
						`<li>${i18n("js_commonUtilIncognitoErrorStep3")}</li>` +
						`<li>${i18n("js_commonUtilIncognitoErrorStep4")}</li>` +
						`<li>${i18n("js_commonUtilIncognitoErrorStep5")}</li>` +
						`<li>${i18n("js_commonUtilIncognitoErrorStep6")}</li>` +
					"</ol>";
		}
		return nativeError.toString().escapeMarkup();
	}

	////////////////////////////////////////////////////////////////////////////////////
	function asSafeTypeValue(entity, asNumeric = false) {

		// if object then get first object property
		let val = (!!entity && (typeof(entity) === "object")) ? entity[Object.keys(entity)[0]] : entity;

		// only if it's valid
		if(!!val) {
			val = (asNumeric ? Number(val) : String(val));
		}
		return (val === null) ? undefined : val;		// null is undefined
	}

	////////////////////////////////////////////////////////////////////////////////////
	function asPrettyByteSize(byteSize) {

		let notation = [" Bytes", " KB", " MB", " GB", " TB", " PB", " EB", " ZB", " YB"];

		if(byteSize === 0) return (0 + notation[0]);

		let idx = Math.floor(Math.log(byteSize) / Math.log(1024));

		return (byteSize / Math.pow(1024, idx)).toFixed(2) * 1 + notation[idx];
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getMimeTypeIconPath(mimeType) {

		let pathToIcons = "/icons/mimeType/";

		if(m_mimeTypeIcons === null) {
			m_mimeTypeIcons = [

				// default
				{ mimeType: "file", icon: "file.svg" },

				// archive
				{ mimeType: "application/zip", icon: "file-archive.svg" },
				{ mimeType: "application/gzip", icon: "file-archive.svg" },

				// doc
				{ mimeType: "text/plain", icon: "file-text.svg" },
				{ mimeType: "text/html", icon: "file-code.svg" },
				{ mimeType: "application/json", icon: "file-code.svg" },
				{ mimeType: "application/pdf", icon: "file-pdf.svg" },
				{ mimeType: "application/msword", icon: "file-word.svg" },
				{ mimeType: "application/vnd.ms-word", icon: "file-word.svg" },
				{ mimeType: "application/vnd.oasis.opendocument.text", icon: "file-word.svg" },
				{ mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml", icon: "file-word.svg" },
				{ mimeType: "application/vnd.ms-excel", icon: "file-excel.svg" },
				{ mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml", icon: "file-excel.svg" },
				{ mimeType: "application/vnd.oasis.opendocument.spreadsheet", icon: "file-excel.svg" },
				{ mimeType: "application/vnd.ms-powerpoint", icon: "file-powerpoint.svg" },
				{ mimeType: "application/vnd.openxmlformats-officedocument.presentationml", icon: "file-powerpoint.svg" },
				{ mimeType: "application/vnd.oasis.opendocument.presentation", icon: "file-powerpoint.svg" },

				// media
				{ mimeType: "image", icon: "file-image.svg" },
				{ mimeType: "audio", icon: "file-audio.svg" },
				{ mimeType: "video", icon: "file-video.svg" },
			];
		}

		for(let i=0, len=m_mimeTypeIcons.length; i<len; i++) {
			if(mimeType.startsWith(m_mimeTypeIcons[i].mimeType)) {
				return (pathToIcons + m_mimeTypeIcons[i].icon);
			}
		}

		return pathToIcons + m_mimeTypeIcons[0].icon;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function nbAlert(msg) {
		// Non blocking alert()
		setTimeout(() => alert(msg));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getUniqId(details = {}) {

		const {
			prefix = "",
			length = 32,
		} = details;

		let dec2hex = (d) => ( (d < 10) ? "0" + String(d) : d.toString(16) );
		let values = new Uint8Array(length / 2);

		window.crypto.getRandomValues(values);
		return prefix + Array.from(values, dec2hex).join("");
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getStringExportFileName(dateVal, prefix, ext) {
		let dateValStr = dateVal.getFullYear() +
			(dateVal.getMonth()+1).toLocaleString('en', {minimumIntegerDigits:2}) +
			dateVal.getDate().toLocaleString('en', {minimumIntegerDigits:2}) + "-" +
			dateVal.getHours().toLocaleString('en', {minimumIntegerDigits:2}) +
			dateVal.getMinutes().toLocaleString('en', {minimumIntegerDigits:2}) +
			dateVal.getSeconds().toLocaleString('en', {minimumIntegerDigits:2});
		return `${prefix}${dateValStr}.${ext}`;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function fetchWithTimeout(url, options, timeout, abortController = null) {

		return new Promise((resolve, reject) => {

			const controller = (abortController instanceof AbortController) ? abortController : new AbortController();
			const timeoutId = setTimeout(() => {
				reject(new Error("timeout"));
				controller.abort();
			}, timeout);

			fetch(url, Object.assign(options, { signal: controller.signal }))
				.then((response) => {
					clearTimeout(timeoutId);
					resolve(response);
				})
				.catch((error) => {
					clearTimeout(timeoutId);
					reject(error);
				});

			// Keeping it clean: A settled fetch() clears the timeout and an expired
			// timeout aborts the fetch().
			// Not using finally() for clearTimeout() bc finally() is executed AFTER
			// resolve()/reject() has terminated and returned. If resolve()/reject()
			// isn't an asynchronous function, the timeout clearing will needlessly wait.
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getUpdateTimeFormattedString(date) {
		if( (date instanceof Date) && !isNaN(date) && (date.getTime() > Global.DEFAULT_VALUE_OF_DATE) ) {
			return `${date.toWebExtensionLocaleString()} (${date.getRelativeTimeString()})`;
		}
		return "";
	}

	////////////////////////////////////////////////////////////////////////////////////
	function refreshUpdateTimeFormattedString(str) {

		let re = new RegExp(`^${i18n("js_commonUtilFeedTooltipUpdate")}\\u2003(.+?) \\(([0-9a-z\\u00a0]+)\\)$`, "m");
		const found = str.match(re);

		// update only short time periods 'just now', 'second', 'minute'
		re = new RegExp(`\\b(${i18n("js_commonRelativeTimeShortJustNow")}|${i18n("js_commonRelativeTimeShortSecond")}|${i18n("js_commonRelativeTimeShortMinute")})`);
		if(!!found && found.length >= 3 && re.test(found[2])) {
			return str.replace(found[2], (new Date(slUtil.asSafeNumericDate(found[1]))).getRelativeTimeString());
		}
		return null;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function replaceInnerContent(containerElement, htmlString) {

		if( !(containerElement instanceof Element) || typeof(htmlString) !== "string" ) {
			throw new Error("Invalid function parameters");
		}

		const doc = (new DOMParser).parseFromString(htmlString, "text/html");
		containerElement.replaceChildren(...doc.body.childNodes);
		return containerElement;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function setActionBadge(mode = 0, details = {}) {

		if(mode === 0) {
			return browser.action.setBadgeText({ text: "" });						// init all windows with no badge
		} else if(mode === 1) {
			browser.action.setBadgeBackgroundColor({ color: [0, 128, 0, 128] });	// set a window with green badge
		} else if(mode === 2) {
			browser.action.setBadgeBackgroundColor({ color: [192, 0, 0, 255] });	// set a window with red badge
		}
		return browser.action.setBadgeText({ text: details.text, windowId: details.windowId });
	}

	////////////////////////////////////////////////////////////////////////////////////
	function createMissingPermissionsDocFrag(style) {

		const frameStyle = "color:black; background:#fff3cd; border:1px solid #ffeeba; border-inline-start:5px solid #ffb100; border-radius:6px;";
		const buttonStyle = "display:inline-block; background:#0056b3; color:white; padding:6px 12px; border-radius:4px; line-height:1.4em; cursor:pointer; user-select:none;";
		const linkStyle = "color:blue; text-decoration:underline; cursor:pointer;";

		const str =	(`<div id='requiredPermissionsMsg' style='all:revert;${frameStyle}${style}'>` +
						`<strong style='color:#795100; line-height:2em;'>${i18n("js_commonUtilPermissionRequiredTitle")}</strong><br>` +
						`${i18n("js_commonUtilPermissionRequiredText")} ` +
						`<span><span id='learnMoreLink' style='${linkStyle}'>${i18n("js_commonUtilPermissionRequiredLearnMore")}</span></span><br><br>` +
						`<span id='requestPermissionsLink' style='${buttonStyle}'>${i18n("js_commonUtilPermissionRequiredButtonText")}</span>` +
					"</div>").replace(/"([^"]+)"/mg, "<b>$1</b>");

		return {
			docFragment: (new DOMParser).parseFromString(str, "text/html").body.firstChild,
			learnMoreAnchorId: "learnMoreLink",
			reqPermAnchorId: "requestPermissionsLink",
		};
	}

	////////////////////////////////////////////////////////////////////////////////////
	function isVersionLessThen(version1, version2) {
		const compare = (v1, v2) => {
			const v1Numbers = v1.split(".").map(x => parseInt(x, 10) || 0);
			const v2Numbers = v2.split(".").map(x => parseInt(x, 10) || 0);
			const maxLen = Math.max(v1Numbers.length, v2Numbers.length);
			for(let i=0; i<maxLen; ++i) {
				const v1Num = v1Numbers[i] || 0;
				const v2Num = v2Numbers[i] || 0;
				if(v1Num < v2Num) return true;
				if(v1Num > v2Num) return false;
			}
			return false; // equal versions
		};
		const targets = Array.isArray(version2) ? version2 : [version2];
		return targets.some(v => compare(version1, v));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function createFeedTooltipText(details) {

		const {
			title = "",
			url = "",
			error = null,
			format = null,
			update = null,
			item = null,
			expired = null,
			fixableParseErrors = null,
		} = details;

		const tooltipLines = [];

		tooltipLines.push(`${i18n("js_commonUtilFeedTooltipTitle")}\u2003${title}`);
		tooltipLines.push(`${i18n("js_commonUtilFeedTooltipUrl")}\u2003${url}`);
		if(!!error) tooltipLines.push(`${i18n("js_commonUtilFeedTooltipError")}\u2003${error}`);
		if(!!format) tooltipLines.push(`${i18n("js_commonUtilFeedTooltipFormat")}\u2003${format}`);
		if(!!update) tooltipLines.push(`${i18n("js_commonUtilFeedTooltipUpdate")}\u2003${update}`);
		if(!!item) tooltipLines.push(`${i18n("js_commonUtilFeedTooltipItems")}\u2003${item}`);
		if(!!expired) tooltipLines.push(`${i18n("js_commonUtilFeedTooltipExpired")}\u2003${i18n("js_commonUtilFeedTooltipYes")}`);
		if(!!fixableParseErrors) tooltipLines.push(`${i18n("js_commonUtilFeedTooltipWarning")}\u2003${i18n("js_commonUtilFeedTooltipWarningFixable")}`);
		tooltipLines.push(`\n${i18n("js_commonUtilFeedTooltipInstructionPreview")}`);

		return tooltipLines.join("\n");
	}

	////////////////////////////////////////////////////////////////////////////////////
	function applyDocumentLocalization(doc) {
		doc.documentElement.dir = localization.getDocumentDirection();
		doc.documentElement.lang = localization.getDocumentLanguage();
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function initializeI18nDocument(doc) {

		await localization.initialize();

		let		list, msg;

		// Initialize i18n textContent
		list = doc.querySelectorAll("[data-i18n]");
		for(let i=0, len=list.length; i<len; ++i) {
			msg = i18n(list[i].getAttribute("data-i18n"));
			if(msg) list[i].textContent = msg;
		}

		// Initialize i18n title
		list = doc.querySelectorAll("[data-i18n-title]");
		for(let i=0, len=list.length; i<len; ++i) {
			msg = i18n(list[i].getAttribute("data-i18n-title"));
			if(msg) list[i].title = msg;
		}

		applyDocumentLocalization(doc);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function debug_storedKeys_list(n=7) {
		if(n & 1) internalPrefs.getOpenTreeFolders().then((obj) => console.log("[Sage-Like] -lsk-FLD", Object.keys(obj).length, obj));
		if(n & 2) internalPrefs.getTreeFeedsData().then((obj) => console.log("[Sage-Like] -lsk-FED", Object.keys(obj).length, obj));
		if(n & 4) internalPrefs.getFeedsWithParsingErrors().then((obj) => console.log("[Sage-Like] -lsk-XWE", Object.keys(obj).length, obj));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function debug_storedKeys_purge(n=7, millisecOld=1) {
		if(n & 1) (new OpenTreeFolders()).purge(millisecOld);
		if(n & 2) (new TreeFeedsData()).purge(millisecOld);
		if(n & 4) (new FeedsWithParsingErrors()).purge(millisecOld);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function debug_alarms_list() {
		browser.alarms.getAll().then((alarms) => {
			for(let i=0, len=alarms.length; i<len; ++i) {
				alarms[i]["scheduledTime"] = (new Date(alarms[i].scheduledTime).toLocaleString(undefined, { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }));
			}
			console.log("[Sage-Like] alarms", alarms);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function debug_reset_counter_and_flag_prefs() {
		internalPrefs.resetCountersAndFlags();
	}

	return {
		randomInteger: randomInteger,
		disableElementTree: disableElementTree,
		writeTextToClipboard: writeTextToClipboard,
		readTextFromClipboard: readTextFromClipboard,
		addUrlToBrowserHistory: addUrlToBrowserHistory,
		deleteUrlFromBrowserHistory: deleteUrlFromBrowserHistory,
		getScrollbarWidth: getScrollbarWidth,
		hasHScroll: hasHScroll,
		hasVScroll: hasVScroll,
		isContentOverflowing: isContentOverflowing,
		hashCode: hashCode,
		asSafeNumericDate: asSafeNumericDate,
		sleep: sleep,
		calcMillisecondTillNextTime: calcMillisecondTillNextTime,
		isElementInViewport: isElementInViewport,
		scrollIntoViewIfNeeded: scrollIntoViewIfNeeded,
		numberOfVItemsInViewport: numberOfVItemsInViewport,
		bookmarksFoldersAsCollection: bookmarksFoldersAsCollection,
		bookmarksFeedsAsCollection: bookmarksFeedsAsCollection,
		bookmarksFeedUrlsAsCollection: bookmarksFeedUrlsAsCollection,
		bookmarksSubTreeFeedIdsAsArray: bookmarksSubTreeFeedIdsAsArray,
		isDescendantOfRoot: isDescendantOfRoot,
		replaceMozExtensionOriginURL: replaceMozExtensionOriginURL,
		invertColor: invertColor,
		contrastColor: contrastColor,
		getQueryStringValue: getQueryStringValue,
		getURLQueryStringValue: getURLQueryStringValue,
		getBrowserVersion: getBrowserVersion,
		getParkedTabUrl: getParkedTabUrl,
		getFeedPreviewUrlPrefix: getFeedPreviewUrlPrefix,
		getFeedPreviewUrl: getFeedPreviewUrl,
		isRegExpValid: isRegExpValid,
		validURL: validURL,
		validRelativeURL: validRelativeURL,
		incognitoErrorMessage: incognitoErrorMessage,
		getElementViewportRect: getElementViewportRect,
		getHScrollWidth: getHScrollWidth,
		getVScrollWidth: getVScrollWidth,
		asSafeTypeValue: asSafeTypeValue,
		asPrettyByteSize: asPrettyByteSize,
		getMimeTypeIconPath: getMimeTypeIconPath,
		nbAlert: nbAlert,
		getUniqId: getUniqId,
		getStringExportFileName: getStringExportFileName,
		fetchWithTimeout: fetchWithTimeout,
		getUpdateTimeFormattedString: getUpdateTimeFormattedString,
		refreshUpdateTimeFormattedString: refreshUpdateTimeFormattedString,
		replaceInnerContent: replaceInnerContent,
		setActionBadge: setActionBadge,
		createMissingPermissionsDocFrag: createMissingPermissionsDocFrag,
		isVersionLessThen: isVersionLessThen,
		createFeedTooltipText: createFeedTooltipText,
		applyDocumentLocalization: applyDocumentLocalization,
		initializeI18nDocument: initializeI18nDocument,
		debug_storedKeys_list: debug_storedKeys_list,
		debug_storedKeys_purge: debug_storedKeys_purge,
		debug_alarms_list: debug_alarms_list,
		debug_reset_counter_and_flag_prefs: debug_reset_counter_and_flag_prefs,
	};
})();
