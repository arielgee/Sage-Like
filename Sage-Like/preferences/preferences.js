"use strict";

const preferences = (function() {

	const ID_OPTION_USER_FONT_NAME = "optionUserFontName";
	const ID_OPTION_CHECK_FEEDS_TIME_OF_DAY = "optionCheckFeedsTimeOfDay";

	let m_elmNavigationItems;

	// Feeds block
	let m_elmRootFeedsFolder;
	let m_elmCheckFeedsOnSbOpen;
	let m_elmCheckFeedsInterval;
	let m_elmCheckFeedsWhenSbClosed;
	let m_elmCheckFeedsMethod;
	let m_elmFetchTimeout;
	let m_elmBypassCache;
	let m_elmShowFeedStats;
	let m_elmSortFeedItems;
	let m_elmDetectFeedsInWebPage;
	let m_elmTimeOfDayBox;
	let m_elmInputTime;

	// Behavior block
	let m_elmFolderClickAction;
	let m_elmClickOpensFeedPreview;
	let m_elmFeedItemOpenMethod;
	let m_elmMarkFeedPreviewUrlsAsVisited;

	// Appearance block
	let m_elmUIDensity;
	let m_elmUILocale;
	let m_elmFontName;
	let m_elmFontSizePercent;
	let m_elmColorBackground;
	let m_elmColorDialogBackground;
	let m_elmColorSelect;
	let m_elmColorText;
	let m_elmColorIcons;
	let m_elmRadioIconsColors;
	let m_elmIncreaseUnvisitedFontSize;
	let m_elmBtnCustomTreeCtxMenu;
	let m_elmBtnCustomListCtxMenu;
	let m_elmShowFeedItemDesc;
	let m_elmShowFeedItemDescAttach;
	let m_elmFeedItemDescDelay;
	let m_elmColorFeedItemDescBackground;
	let m_elmColorFeedItemDescText;
	let m_elmShowTryOpenLinkInFeedPreview;
	let m_elmUseCustomCSSFeedPreview;
	let m_elmImportCustomCSSSource;
	let m_elmBtnEditCSSSource;
	let m_elmBtnClearCSSSource;
	let m_elmUserFontBox;
	let m_elmUserFontName;
	let m_elmCustomCtxMenuBox;

	// Miscellaneous block
	let m_elmExportOpml;
	let m_elmImportOpml;
	let m_elmExportPreferences;
	let m_elmImportPreferences;
	let m_elmBtnRestoreDefaults;
	let m_elmBtnReloadExtension;

	let m_elmMessageBox;
	let m_elmBtnMessageBoxOK;
	let m_funcOnCloseMessageBox;
	let m_elmHelpInfoTooltipBox;
	let m_elmPageOverlay;

	let m_funcResolveGetTimeOfDay;
	let m_funcResolveGetUserFontName;
	let m_funcResolveGetCustomCtxMenu;

	const m_lockBookmarksEventHandler = new Locker();
	let m_winIdNotepad = [0];
	let m_singleBlockMode = false;
	let m_timeoutHelpInfo = null;
	let m_ignoreFocusBlur = false;

	initialization();

	////////////////////////////////////////////////////////////////////////////////////
	function initialization() {
		slUtil.applyDocumentLocalization(document);
		document.addEventListener("DOMContentLoaded", onDOMContentLoaded);
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function onDOMContentLoaded() {

		await slUtil.initializeI18nDocument(document);

		m_elmNavigationItems = document.getElementById("navigationItems");

		// Feeds block
		m_elmRootFeedsFolder = document.getElementById("rootFeedsFolder");
		m_elmCheckFeedsOnSbOpen = document.getElementById("checkFeedsOnSbOpen");
		m_elmCheckFeedsInterval = document.getElementById("checkFeedsInterval");
		m_elmCheckFeedsWhenSbClosed = document.getElementById("checkFeedsWhenSbClosed");
		m_elmCheckFeedsMethod = document.getElementById("checkFeedsMethod");
		m_elmFetchTimeout = document.getElementById("fetchTimeout");
		m_elmBypassCache = document.getElementById("bypassCache");
		m_elmShowFeedStats = document.getElementById("showFeedStats");
		m_elmSortFeedItems = document.getElementById("sortFeedItems");
		m_elmDetectFeedsInWebPage = document.getElementById("detectFeedsInWebPage");

		// Behavior block
		m_elmFolderClickAction = document.getElementById("folderClickAction");
		m_elmClickOpensFeedPreview = document.getElementById("clickOpensFeedPreview");
		m_elmFeedItemOpenMethod = document.getElementById("feedItemOpenMethod");
		m_elmMarkFeedPreviewUrlsAsVisited = document.getElementById("markFeedPreviewUrlsAsVisited");

		// Appearance block
		m_elmUIDensity = document.getElementById("UIDensity");
		m_elmUILocale = document.getElementById("uiLocale");
		m_elmFontName = document.getElementById("fontName");
		m_elmFontSizePercent = document.getElementById("fontSizePercent");
		m_elmColorBackground = document.getElementById("colorBk");
		m_elmColorDialogBackground = document.getElementById("colorDlgBk");
		m_elmColorSelect = document.getElementById("colorSelect");
		m_elmColorText = document.getElementById("colorText");
		m_elmColorIcons = document.getElementById("colorIcons");
		m_elmRadioIconsColors = document.getElementsByName("iconsColor");
		m_elmIncreaseUnvisitedFontSize = document.getElementById("increaseUnvisitedFontSize");
		m_elmBtnCustomTreeCtxMenu = document.getElementById("btnCustomTreeCtxMenu");
		m_elmBtnCustomListCtxMenu = document.getElementById("btnCustomListCtxMenu");
		m_elmShowFeedItemDesc = document.getElementById("showFeedItemDesc");
		m_elmShowFeedItemDescAttach = document.getElementById("showFeedItemDescAttach");
		m_elmFeedItemDescDelay = document.getElementById("feedItemDescDelay");
		m_elmColorFeedItemDescBackground = document.getElementById("colorFeedItemDescBk");
		m_elmColorFeedItemDescText = document.getElementById("colorFeedItemDescText");
		m_elmShowTryOpenLinkInFeedPreview = document.getElementById("showTryOpenLinkInFeedPreview");
		m_elmUseCustomCSSFeedPreview = document.getElementById("useCustomCSSFeedPreview");
		m_elmImportCustomCSSSource = document.getElementById("importCustomCSSSource");
		m_elmBtnEditCSSSource = document.getElementById("btnEditCSSSource");
		m_elmBtnClearCSSSource = document.getElementById("btnClearCSSSource");

		// Miscellaneous block
		m_elmExportOpml = document.getElementById("btnExportOPML");
		m_elmImportOpml = document.getElementById("inputImportOPML");
		m_elmExportPreferences = document.getElementById("btnExportPreferences");
		m_elmImportPreferences = document.getElementById("inputImportPreferences");
		m_elmBtnRestoreDefaults = document.getElementById("btnRestoreDefaults");
		m_elmBtnReloadExtension = document.getElementById("btnReloadExtension");

		m_elmHelpInfoTooltipBox = document.getElementById("helpInfoTooltipBox");
		m_elmPageOverlay = document.getElementById("pageOverlay");

		setVariousElementsTitles();
		addEventListeners();
		getSavedPreferences();
	}

	////////////////////////////////////////////////////////////////////////////////////
	function addEventListeners() {

		// handle scrolling of the .mainContent div when an input gets focus
		window.addEventListener("focus", () => window.scrollTo({ left: 0 }), true);

		m_elmNavigationItems.addEventListener("click", onClickNavigationItem);

		// Feeds block
		m_elmRootFeedsFolder.addEventListener("change", onChangeRootFeedsFolder);
		m_elmCheckFeedsOnSbOpen.addEventListener("change", onChangeCheckFeedsOnSbOpen);
		m_elmCheckFeedsInterval.addEventListener("change", onChangeCheckFeedsInterval);
		m_elmCheckFeedsWhenSbClosed.addEventListener("change", onChangeCheckFeedsWhenSbClosed);
		m_elmCheckFeedsMethod.addEventListener("change", onChangeCheckFeedsMethod);
		m_elmFetchTimeout.addEventListener("change", onChangeFetchTimeout);
		m_elmBypassCache.addEventListener("change", onChangeBypassCache);
		m_elmShowFeedStats.addEventListener("change", onChangeShowFeedStats);
		m_elmSortFeedItems.addEventListener("change", onChangeSortFeedItems);
		m_elmDetectFeedsInWebPage.addEventListener("change", onChangeDetectFeedsInWebPage);

		// Behavior block
		m_elmFolderClickAction.addEventListener("change", onChangeFolderClickAction);
		m_elmClickOpensFeedPreview.addEventListener("change", onChangeClickOpensFeedPreview);
		m_elmFeedItemOpenMethod.addEventListener("change", onChangeFeedItemOpenMethod);
		m_elmMarkFeedPreviewUrlsAsVisited.addEventListener("change", onChangeMarkFeedPreviewUrlsAsVisited);

		// Appearance block
		m_elmUIDensity.addEventListener("change", onChangeUIDensity);
		m_elmUILocale.addEventListener("change", onChangeUILocale);
		m_elmFontName.addEventListener("change", onChangeFontName);
		m_elmFontSizePercent.addEventListener("change", onChangeFontSizePercent);
		m_elmColorBackground.addEventListener("change", onChangeColorBackground);
		m_elmColorDialogBackground.addEventListener("change", onChangeColorDialogBackground);
		m_elmColorSelect.addEventListener("change", onChangeColorSelect);
		m_elmColorText.addEventListener("change", onChangeColorText);
		m_elmColorIcons.addEventListener("change", onChangeColorIcons);
		m_elmRadioIconsColors.forEach(r => r.addEventListener("click", onClickRadioIconsColor));
		m_elmIncreaseUnvisitedFontSize.addEventListener("change", onChangeIncreaseUnvisitedFontSize);
		m_elmBtnCustomTreeCtxMenu.addEventListener("click", onClickBtnCustomTreeCtxMenu);
		m_elmBtnCustomListCtxMenu.addEventListener("click", onClickBtnCustomListCtxMenu);
		m_elmShowFeedItemDesc.addEventListener("change", onChangeShowFeedItemDesc);
		m_elmShowFeedItemDescAttach.addEventListener("change", onChangeShowFeedItemDescAttach);
		m_elmFeedItemDescDelay.addEventListener("change", onChangeFeedItemDescDelay);
		m_elmColorFeedItemDescBackground.addEventListener("change", onChangeColorFeedItemDescBackground);
		m_elmColorFeedItemDescText.addEventListener("change", onChangeColorFeedItemDescText);
		m_elmShowTryOpenLinkInFeedPreview.addEventListener("change", onChangeShowTryOpenLinkInFeedPreview);
		m_elmUseCustomCSSFeedPreview.addEventListener("change", onChangeUseCustomCSSFeedPreview);
		m_elmImportCustomCSSSource.addEventListener("change", onChangeImportCustomCSSSource);
		m_elmBtnEditCSSSource.addEventListener("click", onClickBtnEditCSSSource);
		m_elmBtnClearCSSSource.addEventListener("click", onClickBtnClearCSSSource);

		// Miscellaneous block
		m_elmExportOpml.addEventListener("click", onClickExportOpml);
		m_elmImportOpml.addEventListener("change", onChangeImportOpml);
		m_elmExportPreferences.addEventListener("click", onClickExportPreferences);
		m_elmImportPreferences.addEventListener("change", onChangeImportPreferences);
		m_elmBtnRestoreDefaults.addEventListener("click", onClickBtnRestoreDefaults);
		m_elmBtnReloadExtension.addEventListener("click", onClickBtnReloadExtension);

		document.documentElement.addEventListener("click", onClickPreference);	// handle check boxs and text boxs

		document.querySelectorAll(".helpInfo").forEach(e => {
			e.addEventListener("mouseover", onMouseOverHelpInfo);
			e.addEventListener("mouseout", onMouseOutHelpInfo);
		});

		addBookmarksEventListeners();
	}

	////////////////////////////////////////////////////////////////////////////////////
	function addBookmarksEventListeners() {
		browser.bookmarks.onCreated.addListener(onBookmarksEventModifiedHandler);
		browser.bookmarks.onChanged.addListener(onBookmarksEventModifiedHandler);
		browser.bookmarks.onMoved.addListener(onBookmarksEventModifiedHandler);
		browser.bookmarks.onRemoved.addListener(onBookmarksEventRemovedHandler);
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function getSavedPreferences() {

		placePageOverlay(true, true);

		await Promise.allSettled([

			prefs.getSingleBlockModeInPrefsPage().then((singleBlockMode) => {
				if( (m_singleBlockMode = singleBlockMode) ) {
					document.body.style.marginBottom = "0";	// Remove margin-bottom. Its size is to enable scrolling the Miscellaneous block to the top.
					setSingleBlockMode("prefBlockFeeds");
				}
			}),

			// Feeds block /////////////////////////////////////////////////////////////////////////////////
			initializeSelectFeedsFolder(),
			prefs.getCheckFeedsOnSbOpen().then((checked) => m_elmCheckFeedsOnSbOpen.checked = checked ),
			prefs.getCheckFeedsInterval().then((value) => {
				if(value.includes(":")) {
					appendCustomTagOption(m_elmCheckFeedsInterval, value, getEveryDayAtTagOptionText(value), ID_OPTION_CHECK_FEEDS_TIME_OF_DAY);
				}
				m_elmCheckFeedsInterval.value = value;
				slUtil.disableElementTree(m_elmCheckFeedsWhenSbClosed.parentElement.parentElement, value === "0");
			}),
			prefs.getCheckFeedsWhenSbClosed().then((checked) => m_elmCheckFeedsWhenSbClosed.checked = checked ),
			prefs.getCheckFeedsMethod().then((value) => {
				m_elmCheckFeedsMethod.value = value;
				m_elmCheckFeedsMethod.title = m_elmCheckFeedsMethod.options[m_elmCheckFeedsMethod.selectedIndex].title;
			}),
			prefs.getFetchTimeout().then((timeoutSec) => m_elmFetchTimeout.value = timeoutSec ),
			prefs.getBypassCache().then((checked) => m_elmBypassCache.checked = checked ),
			prefs.getShowFeedStats().then((checked) => m_elmShowFeedStats.checked = checked ),
			prefs.getSortFeedItems().then((checked) => m_elmSortFeedItems.checked = checked ),
			prefs.getDetectFeedsInWebPage().then((checked) => m_elmDetectFeedsInWebPage.checked = checked ),

			// Behavior block //////////////////////////////////////////////////////////////////////////////
			prefs.getFolderClickAction().then((value) => m_elmFolderClickAction.value = value ),
			prefs.getClickOpensFeedPreview().then((value) => m_elmClickOpensFeedPreview.value = value ),
			prefs.getFeedItemOpenMethod().then((value) => m_elmFeedItemOpenMethod.value = value ),
			prefs.getMarkFeedPreviewUrlsAsVisited().then((value) => m_elmMarkFeedPreviewUrlsAsVisited.value = value ),

			// Appearance block ////////////////////////////////////////////////////////////////////////////
			prefs.getUIDensity().then((value) => m_elmUIDensity.value = value ),
			prefs.getUILocale().then((value) => {
				m_elmUILocale.value = Array.from(m_elmUILocale.options).some(opt => opt.value === value) ? value : "browser";
			}),
			prefs.getFontName().then((fontName) => {
				let inStock = false;
				Array.prototype.map.call(m_elmFontName.options, e => inStock |= (e.value === fontName) );
				if(!inStock) {
					appendCustomTagOption(m_elmFontName, fontName, getUserFontNameTagOptionText(fontName), ID_OPTION_USER_FONT_NAME);
				}
				m_elmFontName.value = fontName;
			}),
			prefs.getFontSizePercent().then((value) => m_elmFontSizePercent.value = value ),
			prefs.getColorBackground().then((color) => setColorInput(m_elmColorBackground, color) ),
			prefs.getColorDialogBackground().then((color) => setColorInput(m_elmColorDialogBackground, color) ),
			prefs.getColorSelect().then((color) => setColorInput(m_elmColorSelect, color) ),
			prefs.getColorText().then((color) => setColorInput(m_elmColorText, color) ),
			prefs.getIconsColor().then((color) => {
				const pair = Global.SIDEBAR_ICONS_COLOR_PAIR(color);
				setColorInput(m_elmColorIcons, pair.color);
				if(pair.hasOwnProperty("id")) {
					m_elmRadioIconsColors[pair.id].checked = true;
				}
				if(pair.hasOwnProperty("invalid")) {
					prefs.setIconsColor(pair.id);
				}
			}),
			prefs.getIncreaseUnvisitedFontSize().then((checked) => m_elmIncreaseUnvisitedFontSize.checked = checked ),
			prefs.getShowFeedItemDesc().then((checked) => {
				m_elmShowFeedItemDesc.checked = checked;
				slUtil.disableElementTree(m_elmShowFeedItemDescAttach.parentElement.parentElement, !checked);
				slUtil.disableElementTree(m_elmFeedItemDescDelay.parentElement.parentElement, !checked);
				slUtil.disableElementTree(m_elmColorFeedItemDescBackground.parentElement.parentElement, !checked);
			}),
			prefs.getShowFeedItemDescAttach().then((checked) => m_elmShowFeedItemDescAttach.checked = checked ),
			prefs.getFeedItemDescDelay().then((delayMillisec) => m_elmFeedItemDescDelay.value = delayMillisec ),
			prefs.getColorFeedItemDescBackground().then((color) => setColorInput(m_elmColorFeedItemDescBackground, color) ),
			prefs.getColorFeedItemDescText().then((color) => setColorInput(m_elmColorFeedItemDescText, color) ),
			prefs.getShowTryOpenLinkInFeedPreview().then((checked) => m_elmShowTryOpenLinkInFeedPreview.checked = checked ),
			prefs.getUseCustomCSSFeedPreview().then(async (checked) => {
				m_elmUseCustomCSSFeedPreview.checked = checked;
				if(checked) {
					const hash = await prefs.getCustomCSSSourceHash();
					slUtil.disableElementTree(m_elmBtnEditCSSSource, (hash.length === 0));
					slUtil.disableElementTree(m_elmBtnClearCSSSource, (hash.length === 0));
					flashCustomCSSImportButton();
				} else {
					slUtil.disableElementTree(m_elmImportCustomCSSSource.parentElement.parentElement, true);
					slUtil.disableElementTree(document.getElementById("customCSSLinkPreference"), true);
				}
			}),
		]);

		placePageOverlay(false);
	}

	//==================================================================================
	//=== Event Listeners
	//==================================================================================

	////////////////////////////////////////////////////////////////////////////////////
	async function onClickNavigationItem(event) {
		let jumpTargetId = event.target.getAttribute("data-jumpTargetId");
		if(!!jumpTargetId) {
			if(m_singleBlockMode) {
				setSingleBlockMode(jumpTargetId);
			} else {
				document.getElementById(jumpTargetId).scrollIntoView(true);
				window.scrollTo({ left: 0 });
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickPreference(event) {

		const target = event.target;

		if(!!!target) return;

		if(target.classList.contains("helpInfo")) {

			event.preventDefault();		// Prevent checkbox from being toggled when clicking on helpInfo icon inside a label

		} else if(target.classList.contains("preference") ) {

			const elmInput = target.querySelector("input[type=checkbox],input[type=text]");

			if(!!elmInput) {
				event.stopPropagation();

				if(elmInput.type === "checkbox") {
					elmInput.click();
				} else if(elmInput.type === "text") {
					elmInput.focus();
					elmInput.select();
				}
				window.scrollTo({ left: 0 });
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeRootFeedsFolder(event) {
		prefs.setRootFeedsFolderId(m_elmRootFeedsFolder.value).then(()=> {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_ROOT_FOLDER);
		});
		slUtil.disableElementTree(m_elmImportOpml.parentElement.parentElement, m_elmRootFeedsFolder.value === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET);
		flashRootFeedsFolderElement();
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeCheckFeedsOnSbOpen(event) {
		prefs.setCheckFeedsOnSbOpen(m_elmCheckFeedsOnSbOpen.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_CHECK_FEEDS_ON_SB_OPEN);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeCheckFeedsInterval(event) {

		if(m_elmCheckFeedsInterval.value === "-1") {

			let initValue = "12:00";
			let elmOption = document.getElementById(ID_OPTION_CHECK_FEEDS_TIME_OF_DAY);

			if(elmOption !== null) {
				initValue = elmOption.value;
			}

			getTimeOfDay(initValue).then((timeValue) => {

				if(timeValue === "") {

					// time of day box was dismissed
					prefs.getCheckFeedsInterval().then((value) => {
						m_elmCheckFeedsInterval.value = value;
					});

				} else {

					if(elmOption === null) {
						appendCustomTagOption(m_elmCheckFeedsInterval, timeValue, getEveryDayAtTagOptionText(timeValue), ID_OPTION_CHECK_FEEDS_TIME_OF_DAY);
					} else {
						elmOption.value = timeValue;
						elmOption.textContent = getEveryDayAtTagOptionText(timeValue);
					}
					m_elmCheckFeedsInterval.value = timeValue;

					prefs.setCheckFeedsInterval(timeValue).then(() => {
						broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_CHECK_FEEDS_INTERVAL);
					});
				}
			});

		} else {
			prefs.setCheckFeedsInterval(m_elmCheckFeedsInterval.value).then(() => {
				broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_CHECK_FEEDS_INTERVAL);
			});
		}
		slUtil.disableElementTree(m_elmCheckFeedsWhenSbClosed.parentElement.parentElement, m_elmCheckFeedsInterval.value === "0");
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeCheckFeedsWhenSbClosed(event) {
		prefs.setCheckFeedsWhenSbClosed(m_elmCheckFeedsWhenSbClosed.checked);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeCheckFeedsMethod(event) {
		m_elmCheckFeedsMethod.title = m_elmCheckFeedsMethod.options[m_elmCheckFeedsMethod.selectedIndex].title;
		prefs.setCheckFeedsMethod(m_elmCheckFeedsMethod.value);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeFetchTimeout(event) {
		if(m_elmFetchTimeout.value.match(m_elmFetchTimeout.pattern) === null) {
			prefs.getFetchTimeout().then((timeoutSec) => {
				m_elmFetchTimeout.value = timeoutSec;
			});
		} else {
			prefs.setFetchTimeout(m_elmFetchTimeout.value);
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeBypassCache(event) {
		prefs.setBypassCache(m_elmBypassCache.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_BYPASS_CACHE);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeShowFeedStats(event) {
		prefs.setShowFeedStats(m_elmShowFeedStats.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_SHOW_FEED_STATS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeSortFeedItems(event) {
		prefs.setSortFeedItems(m_elmSortFeedItems.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_SORT_FEED_ITEMS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeDetectFeedsInWebPage(event) {
		prefs.setDetectFeedsInWebPage(m_elmDetectFeedsInWebPage.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_DETECT_FEEDS_IN_WEB_PAGE);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeFolderClickAction(event) {
		prefs.setFolderClickAction(parseInt(m_elmFolderClickAction.value));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeClickOpensFeedPreview(event) {
		prefs.setClickOpensFeedPreview(parseInt(m_elmClickOpensFeedPreview.value));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeFeedItemOpenMethod(event) {
		prefs.setFeedItemOpenMethod(parseInt(m_elmFeedItemOpenMethod.value));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeMarkFeedPreviewUrlsAsVisited(event) {
		prefs.setMarkFeedPreviewUrlsAsVisited(parseInt(m_elmMarkFeedPreviewUrlsAsVisited.value));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeUIDensity(event) {
		prefs.setUIDensity(m_elmUIDensity.value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_UI_DENSITY);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeUILocale(event) {
		prefs.setUILocale(m_elmUILocale.value).then(() => {
			showMessageBox(i18n("js_prefsMsgBoxCaptionNotice"), i18n("js_prefsLocaleReloadRequired"), browser.runtime.reload);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeFontName(event) {

		if(m_elmFontName.value === "-1") {

			let initValue = "";
			let elmOption = document.getElementById(ID_OPTION_USER_FONT_NAME);

			if(elmOption !== null) {
				initValue = elmOption.value;
			}

			getUserFontName(initValue).then((userFontName) => {

				if(userFontName === "") {

					// user font box was dismissed
					prefs.getFontName().then((value) => {
						m_elmFontName.value = value;
					});

				} else {

					let stockName = "";

					// look if font name exists in stock
					Array.prototype.map.call(m_elmFontName.options, e => {
						if(e.value.toLowerCase() === userFontName.toLowerCase()) {
							stockName = e.value;
						}
					});

					// font name not in stock
					if(stockName === "") {

						if(elmOption === null) {
							appendCustomTagOption(m_elmFontName, userFontName, getUserFontNameTagOptionText(userFontName), ID_OPTION_USER_FONT_NAME);
						} else {
							elmOption.value = userFontName;
							elmOption.textContent = getUserFontNameTagOptionText(userFontName);
						}
					} else {
						userFontName = stockName;		// use the font as it is written in stock
					}
					m_elmFontName.value = userFontName;

					prefs.setFontName(m_elmFontName.value).then(() => {
						broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_FONT_NAME);
					});
				}
			});

		} else {
			prefs.setFontName(m_elmFontName.value).then(() => {
				broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_FONT_NAME);
			});
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeFontSizePercent(event) {
		prefs.setFontSizePercent(m_elmFontSizePercent.value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_FONT_SIZE_PERCENT);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeColorBackground(event) {
		m_elmColorBackground.title = colorInputTitle(m_elmColorBackground.value);
		prefs.setColorBackground(m_elmColorBackground.value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeColorDialogBackground(event) {
		m_elmColorDialogBackground.title = colorInputTitle(m_elmColorDialogBackground.value);
		prefs.setColorDialogBackground(m_elmColorDialogBackground.value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeColorSelect(event) {
		m_elmColorSelect.title = colorInputTitle(m_elmColorSelect.value);
		prefs.setColorSelect(m_elmColorSelect.value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeColorText(event) {
		m_elmColorText.title = colorInputTitle(m_elmColorText.value);
		prefs.setColorText(m_elmColorText.value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeColorIcons(event) {
		const value = m_elmColorIcons.value
		m_elmColorIcons.title = colorInputTitle(value);

		const pair = Global.SIDEBAR_ICONS_COLOR_PAIR(value);
		if(pair.hasOwnProperty("id")) {
			m_elmRadioIconsColors[pair.id].checked = true;
		} else {
			m_elmRadioIconsColors.forEach(r => r.checked = false );	// uncheck all if color not in list
		}

		prefs.setIconsColor(value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickRadioIconsColor(event) {
		const pair = Global.SIDEBAR_ICONS_COLOR_PAIR(event.target.value);
		setColorInput(m_elmColorIcons, pair.color);
		prefs.setIconsColor(pair.id).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeIncreaseUnvisitedFontSize(event) {
		prefs.setIncreaseUnvisitedFontSize(m_elmIncreaseUnvisitedFontSize.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_INCREASE_UNVISITED_FONT_SIZE);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function onClickBtnCustomTreeCtxMenu(event) {
		const hiddenItems = await prefs.getTreeCtxMnuHiddenItems();
		const result = await getCustomContextMenu("tree", hiddenItems);
		if(Array.isArray(result)) prefs.setTreeCtxMnuHiddenItems(result);
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function onClickBtnCustomListCtxMenu(event) {
		const hiddenItems = await prefs.getListCtxMnuHiddenItems();
		const result = await getCustomContextMenu("list", hiddenItems);
		if(Array.isArray(result)) prefs.setListCtxMnuHiddenItems(result);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeShowFeedItemDesc(event) {
		prefs.setShowFeedItemDesc(m_elmShowFeedItemDesc.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_SHOW_FEED_ITEM_DESC);
		});
		slUtil.disableElementTree(m_elmFeedItemDescDelay.parentElement.parentElement, !m_elmShowFeedItemDesc.checked);
		slUtil.disableElementTree(m_elmShowFeedItemDescAttach.parentElement.parentElement, !m_elmShowFeedItemDesc.checked);
		slUtil.disableElementTree(m_elmColorFeedItemDescBackground.parentElement.parentElement, !m_elmShowFeedItemDesc.checked);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeShowFeedItemDescAttach(event) {
		prefs.setShowFeedItemDescAttach(m_elmShowFeedItemDescAttach.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_SHOW_FEED_ITEM_DESC_ATTACH);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeFeedItemDescDelay(event) {
		if(m_elmFeedItemDescDelay.value.match(m_elmFeedItemDescDelay.pattern) === null) {
			prefs.getFeedItemDescDelay().then((delayMillisec) => {
				m_elmFeedItemDescDelay.value = delayMillisec;
			});
		} else {
			prefs.setFeedItemDescDelay(m_elmFeedItemDescDelay.value).then(() => {
				broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_FEED_ITEM_DESC_DELAY);
			});
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeColorFeedItemDescBackground(event) {
		m_elmColorFeedItemDescBackground.title = colorInputTitle(m_elmColorFeedItemDescBackground.value);
		prefs.setColorFeedItemDescBackground(m_elmColorFeedItemDescBackground.value).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_FEED_ITEM_DESC_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeColorFeedItemDescText(event) {
		m_elmColorFeedItemDescText.title = colorInputTitle(m_elmColorFeedItemDescText.value);
		prefs.setColorFeedItemDescText(m_elmColorFeedItemDescText.value).then(() =>{
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_FEED_ITEM_DESC_COLORS);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeShowTryOpenLinkInFeedPreview(event) {
		prefs.setShowTryOpenLinkInFeedPreview(m_elmShowTryOpenLinkInFeedPreview.checked).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_SHOW_TRY_OPEN_LINK_IN_FEED_PREVIEW);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeUseCustomCSSFeedPreview(event) {
		prefs.setUseCustomCSSFeedPreview(m_elmUseCustomCSSFeedPreview.checked).then(() => {
			prefs.getCustomCSSSourceHash().then((hash) => {

				if(m_elmUseCustomCSSFeedPreview.checked) {
					slUtil.disableElementTree(m_elmImportCustomCSSSource.parentElement.parentElement, false);
					slUtil.disableElementTree(document.getElementById("customCSSLinkPreference"), false);
					slUtil.disableElementTree(m_elmBtnEditCSSSource, (hash.length === 0));
					slUtil.disableElementTree(m_elmBtnClearCSSSource, (hash.length === 0));
				} else {
					slUtil.disableElementTree(m_elmImportCustomCSSSource.parentElement.parentElement, true);
					slUtil.disableElementTree(document.getElementById("customCSSLinkPreference"), true);
				}

				flashCustomCSSImportButton();
				if(hash.length > 0) {
					prefs.getCustomCSSSource().then((currentSource) => {
						broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_CUSTOM_CSS_SOURCE, currentSource);
					});
				}
			});
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeImportCustomCSSSource(event) {

		ifNotepadWindowIsClosed().then(() => {
			cssFileValidator(event.target.files[0]).then((result) => {

				prefs.getCustomCSSSource().then((prevSource) => {
					prefs.setCustomCSSSource(result.source).then(() => {
						broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_CUSTOM_CSS_SOURCE, prevSource);
					});
				});

				slUtil.disableElementTree(m_elmBtnEditCSSSource, false);
				slUtil.disableElementTree(m_elmBtnClearCSSSource, false);

				flashCustomCSSImportButton();

				if(!!result.warning) {
					showMessageBox(i18n("js_prefsMsgBoxCaptionWarning"), result.warning);
				}

			}).catch((error) => {
				showMessageBox(i18n("js_prefsMsgBoxCaptionError"), error.message);
				console.log("[Sage-Like]", "CSS file validation error", error.cause);
			});
		}).catch(() => { /* if open do nothing */ });
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickBtnEditCSSSource(event) {
		// if notepad windows is not found (or id is zero) the catch() will create a new notepad window
		browser.windows.update(m_winIdNotepad[0], { focused: true }).catch(() => {
			let createData = {
				url: browser.runtime.getURL("notepad/notepad.html"),
				type: "popup",
				allowScriptsToClose: true,
			};
			browser.windows.create(createData).then(win => {
				m_winIdNotepad.push(win.id);
				while(m_winIdNotepad.length > 1) {	// there must be only one
					browser.windows.remove(m_winIdNotepad.shift()).catch(() => { /* if not found do nothing */ });
				}
			});
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickBtnClearCSSSource(event) {
		ifNotepadWindowIsClosed().then(() => {
			prefs.getCustomCSSSource().then((prevSource) => {
				prefs.setCustomCSSSource(prefs.DEFAULTS.customCSSSource).then(() => {
					broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_CUSTOM_CSS_SOURCE, prevSource);
				});
			});
			slUtil.disableElementTree(m_elmBtnEditCSSSource, true);
			slUtil.disableElementTree(m_elmBtnClearCSSSource, true);
			flashCustomCSSImportButton();
		}).catch(() => { /* if open do nothing */ });
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickExportOpml(event) {

		let elmPref = m_elmImportOpml.parentElement.parentElement;
		slUtil.disableElementTree(elmPref, true);

		opml.exportFeeds.run().then((result) => {

			// fileName is missing when download was canceled by user
			if(!!result.fileName) {
				let msg = i18n("js_prefsExportOPMLMsgBoxMessage", [result.stats.feedCount, result.stats.folderCount, result.fileName]);
				showMessageBox(i18n("js_prefsMsgBoxCaptionExport"), msg);
			}

		}).catch((error) => {
			showMessageBox(i18n("js_prefsMsgBoxCaptionError"), error);
			console.log("[Sage-Like]", error);
		}).finally(() => {
			slUtil.disableElementTree(elmPref, false);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeImportOpml(event) {

		browser.runtime.sendMessage({ id: Global.MSG_ID_SUSPEND_BOOKMARKS_EVENT_LISTENER });
		m_lockBookmarksEventHandler.lock();

		let elmPrefOverlayFeedTrans = document.getElementById("prefOverlayFeedTrans");
		let elmPref = m_elmImportOpml.parentElement.parentElement;

		elmPrefOverlayFeedTrans.classList.add("processing");
		slUtil.disableElementTree(elmPref, true);

		opml.importFeeds.run(event.target.files[0]).then((result) => {

			initializeSelectFeedsFolder();
			browser.runtime.sendMessage({ id: Global.MSG_ID_SET_PRIORITY_SELECTED_ITEM_ID, itemId: result.newFolderId });
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_ROOT_FOLDER);

			let skipped = result.stats.outlineCount - (result.stats.feedCount + result.stats.folderCount);
			let msg = i18n("js_prefsImportOPMLMsgBoxMessage", [result.stats.feedCount, result.stats.folderCount]);
			if(skipped > 0) {
				msg += "\n\n" + ( (skipped>1) ? i18n("js_prefsImportOPMLMsgBoxMessageSkipPlural", skipped) : i18n("js_prefsImportOPMLMsgBoxMessageSkipSingular") );
			}
			showMessageBox(i18n("js_prefsMsgBoxCaptionImport"), msg);

		}).catch((error) => {
			showMessageBox(i18n("js_prefsMsgBoxCaptionError"), error);
			console.log("[Sage-Like]", error);
		}).finally(() => {
			browser.runtime.sendMessage({ id: Global.MSG_ID_RESTORE_BOOKMARKS_EVENT_LISTENER });
			m_lockBookmarksEventHandler.unlock();

			elmPrefOverlayFeedTrans.classList.remove("processing");
			slUtil.disableElementTree(elmPref, false);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickExportPreferences(event) {

		let elmPref = m_elmImportPreferences.parentElement.parentElement;
		slUtil.disableElementTree(elmPref, true);

		preferencesData.export.run().then((result) => {

			// fileName is missing when download was canceled by user
			if(!!result.fileName) {
				showMessageBox(i18n("js_prefsMsgBoxCaptionExport"), i18n("js_prefsExportPrefsMsgBoxMessage", result.fileName));
			}

		}).catch((error) => {
			showMessageBox(i18n("js_prefsMsgBoxCaptionError"), error);
			console.log("[Sage-Like]", error);
		}).finally(() => {
			slUtil.disableElementTree(elmPref, false);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onChangeImportPreferences(event) {

		let elmPrefOverlay = document.getElementById("prefOverlayManage");
		let elmPref = m_elmImportPreferences.parentElement.parentElement;

		elmPrefOverlay.classList.add("processing");
		slUtil.disableElementTree(elmPref, true);

		preferencesData.import.run(event.target.files[0]).then(() => {

			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_ALL);
			let msg = i18n("js_prefsImportPrefsMsgBoxMessage");
			showMessageBox(i18n("js_prefsMsgBoxCaptionImport"), msg, () => browser.tabs.reload({ bypassCache: true }) );

		}).catch((error) => {
			showMessageBox(i18n("js_prefsMsgBoxCaptionError"), error);
			console.log("[Sage-Like]", error);
		}).finally(() => {
			elmPrefOverlay.classList.remove("processing");
			slUtil.disableElementTree(elmPref, false);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickBtnRestoreDefaults(event) {
		internalPrefs.restoreDefaults();
		let defPrefs = prefs.restoreDefaults();

		slUtil.disableElementTree(m_elmCheckFeedsWhenSbClosed.parentElement.parentElement, defPrefs.checkFeedsInterval === "0");
		slUtil.disableElementTree(m_elmFeedItemDescDelay.parentElement.parentElement, !defPrefs.showFeedItemDesc);
		slUtil.disableElementTree(m_elmShowFeedItemDescAttach.parentElement.parentElement, !defPrefs.showFeedItemDesc);
		slUtil.disableElementTree(m_elmColorFeedItemDescBackground.parentElement.parentElement, !defPrefs.showFeedItemDesc);
		slUtil.disableElementTree(m_elmImportCustomCSSSource.parentElement.parentElement, !defPrefs.useCustomCSSFeedPreview);
		slUtil.disableElementTree(m_elmImportOpml.parentElement.parentElement, defPrefs.rootFeedsFolderId === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET);

		m_elmRootFeedsFolder.value = defPrefs.rootFeedsFolderId;
		m_elmCheckFeedsOnSbOpen.checked = defPrefs.checkFeedsOnSbOpen;
		m_elmCheckFeedsInterval.value = defPrefs.checkFeedsInterval;
		m_elmCheckFeedsWhenSbClosed.checked = defPrefs.checkFeedsWhenSbClosed;
		m_elmCheckFeedsMethod.value = defPrefs.checkFeedsMethod;
		m_elmCheckFeedsMethod.title = m_elmCheckFeedsMethod.options[m_elmCheckFeedsMethod.selectedIndex].title;
		m_elmFetchTimeout.value = defPrefs.fetchTimeout;
		m_elmBypassCache.checked = defPrefs.bypassCache;
		m_elmSortFeedItems.checked = defPrefs.sortFeedItems;
		m_elmFolderClickAction.value = defPrefs.folderClickAction;
		m_elmClickOpensFeedPreview.value = defPrefs.clickOpensFeedPreview;
		m_elmMarkFeedPreviewUrlsAsVisited.value = defPrefs.markFeedPreviewUrlsAsVisited;
		m_elmFeedItemOpenMethod.value = defPrefs.feedItemOpenMethod;
		m_elmShowFeedStats.checked = defPrefs.showFeedStats;
		m_elmShowFeedItemDesc.checked = defPrefs.showFeedItemDesc;
		m_elmFeedItemDescDelay.value = defPrefs.feedItemDescDelay;
		m_elmShowFeedItemDescAttach.checked = defPrefs.showFeedItemDescAttach;
		setColorInput(m_elmColorFeedItemDescBackground, defPrefs.colorFeedItemDescBk);
		setColorInput(m_elmColorFeedItemDescText, defPrefs.colorFeedItemDescText);
		m_elmDetectFeedsInWebPage.checked = defPrefs.detectFeedsInWebPage;
		m_elmUIDensity.value = defPrefs.UIDensity;
		m_elmUILocale.value = defPrefs.uiLocale;
		m_elmFontName.value = defPrefs.fontName;
		m_elmFontSizePercent.value = defPrefs.fontSizePercent;
		setColorInput(m_elmColorBackground, defPrefs.colorBk);
		setColorInput(m_elmColorDialogBackground, defPrefs.colorDlgBk);
		setColorInput(m_elmColorSelect, defPrefs.colorSelect);
		setColorInput(m_elmColorText, defPrefs.colorText);
		setColorInput(m_elmColorIcons, Global.SIDEBAR_ICONS_COLOR_PAIR(defPrefs.iconsColor).color);
		m_elmRadioIconsColors[defPrefs.iconsColor].checked = true;		// default is the index value 0, so its safe to use it as an index
		m_elmIncreaseUnvisitedFontSize.checked = defPrefs.increaseUnvisitedFontSize;
		m_elmShowTryOpenLinkInFeedPreview.checked = defPrefs.showTryOpenLinkInFeedPreview;
		m_elmUseCustomCSSFeedPreview.checked = defPrefs.useCustomCSSFeedPreview;

		flashRootFeedsFolderElement();
		flashCustomCSSImportButton();
		broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_ALL);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickBtnReloadExtension(event) {
		browser.runtime.reload();
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onMouseOverHelpInfo(event) {

		const target = event.target;
		const offsetParent = target.offsetParent;

		clearTimeout(m_timeoutHelpInfo);

		m_timeoutHelpInfo = setTimeout(() => {

			m_elmHelpInfoTooltipBox.querySelector(".tooltipBoxText").textContent = i18n(target.getAttribute("data-i18n-tooltip-title"));

			const helpInfoTooltipBoxStyle = m_elmHelpInfoTooltipBox.style;

			helpInfoTooltipBoxStyle.left = helpInfoTooltipBoxStyle.top = "0";		// reset position to calculate size properly
			helpInfoTooltipBoxStyle.maxWidth = (target.hasAttribute("data-extra-width") ? "650px" : "");
			helpInfoTooltipBoxStyle.display = "block";

			const offsetParentLeft = (!!offsetParent ? offsetParent.offsetLeft : 0);
			const offsetParentTop = (!!offsetParent ? offsetParent.offsetTop : 0);
			const xOffset = (target.offsetWidth / 2);		// x offset is calculated from the width of the help icon; halfway point
			const yOffset = (target.offsetHeight * 1.5);	// y offset is calculated from the height of the help icon; 1.5 times
			const bRTL = (document.dir === "rtl");

			let x = offsetParentLeft + target.offsetLeft + (bRTL ? -m_elmHelpInfoTooltipBox.offsetWidth + target.offsetWidth - xOffset : xOffset);
			let y = offsetParentTop + target.offsetTop + yOffset;

			// if going out of right edge
			if( (x + m_elmHelpInfoTooltipBox.offsetWidth) > document.documentElement.clientWidth ) {
				x = document.documentElement.offsetWidth - m_elmHelpInfoTooltipBox.offsetWidth-1;
			}

			// if going out of bottom edge (account for scroll position)
			if( (y + m_elmHelpInfoTooltipBox.offsetHeight) > (window.scrollY + document.documentElement.clientHeight) ) {
				y = offsetParentTop + target.offsetTop - m_elmHelpInfoTooltipBox.offsetHeight - (yOffset/3);		// (yOffset/3) is half of the height of the help icon (target)
			}

			helpInfoTooltipBoxStyle.left = (x<1 ? 1 : x) + "px";
			helpInfoTooltipBoxStyle.top = (y<1 ? 1 : y) + "px";

		}, 200);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onMouseOutHelpInfo(event) {
		if( !m_elmHelpInfoTooltipBox.contains(event.relatedTarget) ) {
			clearTimeout(m_timeoutHelpInfo);
			m_elmHelpInfoTooltipBox.style.display = "none";
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function onBookmarksEventModifiedHandler(id, modifyInfo) {

		if(m_lockBookmarksEventHandler.isUnlocked) {

			// Initialize the <select> element only if needed
			if(	((await browser.bookmarks.get(id))[0].type === "folder") ||															// created/moved/changed a folder
				(!!modifyInfo.parentId && ((await browser.bookmarks.getChildren(modifyInfo.parentId)).length === 1)) ||				// created-in/moved-to an empty folder
				(!!modifyInfo.oldParentId && ((await browser.bookmarks.getChildren(modifyInfo.oldParentId)).length === 0)) ) {		// moved last item from folder

				initializeSelectFeedsFolder();
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function onBookmarksEventRemovedHandler(id, removeInfo) {

		if(m_lockBookmarksEventHandler.isUnlocked) {

			// Initialize the <select> element only if needed
			if( (removeInfo.node.type === "folder") ||																			// deleted a folder
				(!!removeInfo.parentId && ((await browser.bookmarks.getChildren(removeInfo.parentId)).length === 0)) ) {		// deleted last item from folder

				initializeSelectFeedsFolder();
			}
		}
	}

	//==================================================================================
	//=== Feeds folder <select> functions
	//==================================================================================

	////////////////////////////////////////////////////////////////////////////////////
	function flashRootFeedsFolderElement() {

		let selected = m_elmRootFeedsFolder.options[m_elmRootFeedsFolder.selectedIndex];

		if(selected === undefined || selected.value === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET) {
			m_elmRootFeedsFolder.classList.add("flash");
		} else {
			m_elmRootFeedsFolder.classList.remove("flash");
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	async function initializeSelectFeedsFolder() {

		const [folderId] = await Promise.all([
			prefs.getRootFeedsFolderId(),
			createSelectFeedsFolderElements()
		]);

		m_elmRootFeedsFolder.value = folderId;

		// if folderId is no longer valid (deleted)
		if(m_elmRootFeedsFolder.options[m_elmRootFeedsFolder.selectedIndex] === undefined) {
			m_elmRootFeedsFolder.value = Global.ROOT_FEEDS_FOLDER_ID_NOT_SET;
		}
		slUtil.disableElementTree(m_elmImportOpml.parentElement.parentElement, m_elmRootFeedsFolder.value === Global.ROOT_FEEDS_FOLDER_ID_NOT_SET);
		setTimeout(() => flashRootFeedsFolderElement(), 500);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function createSelectFeedsFolderElements() {
		return browser.bookmarks.getSubTree(Global.BOOKMARKS_ROOT_GUID).then((bookmarks) => {
			const frag = document.createDocumentFragment();
			const elmOption = createTagOption(Global.ROOT_FEEDS_FOLDER_ID_NOT_SET, i18n("js_prefsSelectFeedsFolderOptionLabel"));
			frag.appendChild(elmOption);

			const folderChildren = bookmarks[0].children;
			for(let i=0, len=folderChildren.length; i<len; ++i) {
				createSelectFeedsFolderSingleElement(frag, folderChildren[i], 0);
			}
			m_elmRootFeedsFolder.replaceChildren(frag);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function createSelectFeedsFolderSingleElement(frag, bookmarkItem, indent) {

		if(bookmarkItem.type === "folder") {
			let elmOption = createTagOption(bookmarkItem.id, "\u2003".repeat(indent) + "\u276F\u2002" + bookmarkItem.title);	/* &emsp; ❯ &ensp; */

			if(bookmarkItem.children.length === 0) {
				let elmNoItem = document.createElement("span");
				elmNoItem.textContent = "\u2003\u2205";		/* &emsp; ∅ */
				elmOption.appendChild(elmNoItem);
			}
			frag.appendChild(elmOption);
			indent++;
			for(let i=0, len=bookmarkItem.children.length; i<len; i++) {
				createSelectFeedsFolderSingleElement(frag, bookmarkItem.children[i], indent);
			}
			indent--;
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function appendCustomTagOption(parent, value, text, id) {
		const elm = createTagOption(value, text);
		elm.id = id;
		parent.appendChild(elm);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function createTagOption(value, text) {
		let elm = document.createElement("option");
		elm.value = value;
		elm.textContent = text;
		return elm;
	}

	//==================================================================================
	//=== User font box functions
	//==================================================================================

	////////////////////////////////////////////////////////////////////////////////////
	function getUserFontName(initValue) {

		return new Promise((resolve) => {

			m_funcResolveGetUserFontName = resolve;

			if(!!!m_elmUserFontBox) {
				m_elmUserFontBox = document.getElementById("userFontBox");
				m_elmUserFontName = document.getElementById("userFontName");
			}

			m_elmUserFontBox.addEventListener("keydown", onKeyDownUserFontBox);
			m_elmUserFontName.addEventListener("blur", onBlurUserFontName);

			m_elmUserFontName.value = initValue;
			m_elmUserFontBox.style.display = "block";

			const bRTL = (document.dir === "rtl");
			const xOffset = (bRTL ? 24 : -24);					// offset from select element
			const yOffset = m_elmFontName.offsetHeight / 2;		// vertically centered to select element

			// initial box position; align with select element the right edges and top edges
			const x = m_elmFontName.offsetLeft - ( bRTL ? 0 : Math.abs(m_elmUserFontBox.offsetWidth - m_elmFontName.offsetWidth) );
			const y = m_elmFontName.offsetTop;

			// adjust box position; 24px from the select element and vertically centered
			m_elmUserFontBox.style.left = (x + xOffset) + "px";
			m_elmUserFontBox.style.top = (y + yOffset) + "px";

			m_elmUserFontName.focus();
			m_elmUserFontName.select();
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function closeUserFontNameBox(value = "") {

		m_elmUserFontBox.style.display = "none";

		m_elmUserFontBox.removeEventListener("keydown", onKeyDownUserFontBox);
		m_elmUserFontName.removeEventListener("blur", onBlurUserFontName);

		if(typeof(m_funcResolveGetUserFontName) === "function") {
			m_funcResolveGetUserFontName(value);
		}
		m_funcResolveGetUserFontName = null;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onKeyDownUserFontBox(event) {
		if( ["Enter","NumpadEnter"].includes(event.code) ) {
			closeUserFontNameBox(m_elmUserFontName.value.trim());
		} else if("Escape" === event.code) {
			closeUserFontNameBox();
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onBlurUserFontName(event) {
		closeUserFontNameBox();
	}

	//==================================================================================
	//=== Time of day box functions
	//==================================================================================

	////////////////////////////////////////////////////////////////////////////////////
	function getTimeOfDay(initValue) {

		return new Promise((resolve) => {

			m_funcResolveGetTimeOfDay = resolve;

			if(!!!m_elmTimeOfDayBox) {
				m_elmTimeOfDayBox = document.getElementById("timeOfDayBox");
				m_elmInputTime = document.getElementById("inputTime");
			}

			m_elmTimeOfDayBox.addEventListener("keydown", onKeyDownTimeOfDayBox);
			m_elmInputTime.addEventListener("blur", onBlurInputTime);

			m_elmInputTime.value = initValue;
			m_elmTimeOfDayBox.style.display = "block";

			const bRTL = (document.dir === "rtl");
			const xOffset = (bRTL ? 24 : -24);							// offset from select element
			const yOffset = m_elmCheckFeedsInterval.offsetHeight / 2;	// vertically centered to select element

			// initial box position; align with select element the right edges and top edges
			const x = m_elmCheckFeedsInterval.offsetLeft - ( bRTL ? 0 : Math.abs(m_elmTimeOfDayBox.offsetWidth - m_elmCheckFeedsInterval.offsetWidth) );
			const y = m_elmCheckFeedsInterval.offsetTop;

			// adjust box position; 24px from the select element and vertically centered
			m_elmTimeOfDayBox.style.left = (x + xOffset) + "px";
			m_elmTimeOfDayBox.style.top = (y + yOffset) + "px";

			m_elmInputTime.focus();
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function closeTimeOfDayBox(bApply = false) {

		setTimeout(() => m_elmTimeOfDayBox.style.display = "none");		// to avoid: "TypeError: Property 'handleEvent' is not callable."

		m_elmTimeOfDayBox.removeEventListener("keydown", onKeyDownTimeOfDayBox);
		m_elmInputTime.removeEventListener("blur", onBlurInputTime);

		m_elmInputTime.blur();	// remove focus from input box to set the final value to the 'value' property

		if(typeof(m_funcResolveGetTimeOfDay) === "function") {
			m_funcResolveGetTimeOfDay(bApply ? m_elmInputTime.value : "");
		}
		m_funcResolveGetTimeOfDay = null;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onKeyDownTimeOfDayBox(event) {
		if( ["Enter","NumpadEnter"].includes(event.code) ) {
			closeTimeOfDayBox(true);
		} else if("Escape" === event.code) {
			closeTimeOfDayBox();
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onBlurInputTime(event) {
		closeTimeOfDayBox();
	}

	//==================================================================================
	//=== Custom Context Menu box functions
	//==================================================================================

	////////////////////////////////////////////////////////////////////////////////////
	function getCustomContextMenu(setName, hiddenItems) {

		const ItemSet = {
			tree: {
				classes: ["tree-item-ctx", "tree-item-folder-ctx", "tree-ctx"],	// "tree-item-unauthorized-ctx" is not included. it can't be hidden; it's only shown when a feed is unauthorized
				caption: i18n("js_prefsTreeViewContextMenuBoxCaption"),
			},
			list: {
				classes: ["list-item-ctx", "list-ctx"],
				caption: i18n("js_prefsListViewContextMenuBoxCaption"),
			},
		};
		const theSet = ItemSet[setName];

		if(!theSet) throw new Error("[Sage-Like] Invalid setName. It must be " + Object.keys(ItemSet).map(k => `'${k}'`).join(" or "));
		if(!Array.isArray(hiddenItems)) throw new Error("[Sage-Like] hiddenItems must be an array");

		return new Promise((resolve) => {

			m_funcResolveGetCustomCtxMenu = resolve;

			if(!!!m_elmCustomCtxMenuBox) {
				m_elmCustomCtxMenuBox = document.getElementById("customCtxMenuBox");
			}

			m_elmCustomCtxMenuBox.addEventListener("click", onClickCustomContextMenuBox);
			m_elmCustomCtxMenuBox.addEventListener("keydown", onKeyDownCustomContextMenuBox);
			m_elmCustomCtxMenuBox.addEventListener("blur", onBlurCustomContextMenuBox);

			document.getElementById("customCtxMenuBoxCaption").textContent = theSet.caption;

			const frag = document.createDocumentFragment();

			const createCtxMnuItem = (item, isSubmenuParentItem, isSubmenuItem) => {

				const checkbox = document.createElement("input");
				checkbox.type = "checkbox";
				checkbox.id = `cbx-${item.id}`;
				checkbox.className = "preferenceCheckboxInput ctxMenuItemCheckbox";
				checkbox.checked = !hiddenItems.includes(item.id);					// checked if not in the hidden items list
				checkbox.setAttribute("data-id", item.id);
				checkbox.addEventListener("blur", onBlurCustomContextMenuBox);

				const span = document.createElement("span");
				span.className = "ctxMenuItemText";
				span.textContent = item.text;

				// Div container element contains both checkbox & span. this allows ommitting checkbox's 'for' attribute.
				// checkbox & span have 'pointer-events: none;' in CSS, so clicking anywhere on the div container will toggle the checkbox
				const elm = document.createElement("div");
				elm.className = "ctxMenuItemContainer" + (isSubmenuParentItem ? " submenu-parent-item" : "") + (isSubmenuItem ? " submenu-item" : "");
				elm.append(checkbox, span);

				frag.appendChild(elm);
			};

			// ASSUMPTION: If some of an item's classes are in the set, its submenu items (if any) are too. submenu items share the exact same classes as their parent item
			const viewItems = getContextMenuItems().filter(item => item.class.split(" ").some(cls => theSet.classes.includes(cls)));

			for(let i=0, len=viewItems.length; i<len; ++i) {

				const item = viewItems[i];
				const submenuItems = item.submenuItems ?? [];

				createCtxMnuItem(item, !!item.submenuItems, false);
				for(let j=0, jLen=submenuItems.length; j<jLen; ++j) {
					createCtxMnuItem(submenuItems[j], false, true);	// ASSUMPTION: submenu items are never a submenu parent item
				}

				// if a new group is coming up then add a separator
				if( (i < viewItems.length-1) && (item.group < viewItems[i+1].group) ) {
					const sep = document.createElement("hr");
					sep.className = "ctxMenuItemSeparator";
					frag.appendChild(sep);
				}
			}
			handleCustomContextMenuSubmenuItemsState(Array.from(frag.children));

			document.getElementById("customCtxMenuItemsContainer").replaceChildren(frag);

			m_elmCustomCtxMenuBox.style.display = "block";
			document.documentElement.style.overflow = "hidden";

			const elmMain = document.querySelector(".mainContent");
			const x = window.scrollX + elmMain.offsetLeft + ((elmMain.clientWidth - m_elmCustomCtxMenuBox.offsetWidth) / 2);
			const y = window.scrollY + ((document.documentElement.clientHeight - m_elmCustomCtxMenuBox.offsetHeight) / 2);

			m_elmCustomCtxMenuBox.style.left = Math.max(0, x) + "px";
			m_elmCustomCtxMenuBox.style.top = Math.max(0, y) + "px";

			m_elmCustomCtxMenuBox.focus();
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function handleCustomContextMenuSubmenuItemsState(elms) {

		let parents;
		if( Array.isArray(elms) && elms.length > 0 && elms[0].classList.contains("ctxMenuItemContainer") ) {
			parents = elms.filter(c => c.classList.contains("submenu-parent-item"));
		} else {
			parents = m_elmCustomCtxMenuBox.querySelectorAll(".submenu-parent-item");
		}

		m_ignoreFocusBlur = true;
		for(let i=0, len=parents.length; i<len; ++i) {
			let item = parents[i];
			// handle the menu item if it's not a submenu and the following item is a submenu
			if( item.nextElementSibling?.classList.contains("submenu-item") && !item.classList.contains("submenu-item")) {

				const bChecked = item.firstElementChild.checked;
				do {
					item = item.nextElementSibling;
					item.classList.toggle("disabled", !bChecked);
					Array.from(item.children).forEach(c => c.disabled = !bChecked);	// disabling a focused element triggers blur and closes the box
				} while (item.nextElementSibling?.classList.contains("submenu-item"));
			}
		}
		setTimeout(() => m_ignoreFocusBlur = false, 250);	// wait for potential blur events to finish before allowing focus/blur handling again
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getChildlessCustomContextMenuParentSubmenuItems() {

		const parents = m_elmCustomCtxMenuBox.querySelectorAll(".submenu-parent-item");
		const childlessIds = [];

		for(let i=0, len=parents.length; i<len; ++i) {
			let item = parents[i];

			// handle only childless parent menu items that are checked
			if(!item.firstElementChild.checked) continue;

			// handle the menu item if it's not a submenu and the following item is a submenu
			if( item.nextElementSibling?.classList.contains("submenu-item") && !item.classList.contains("submenu-item")) {

				let hasChecked = false;
				do {
					item = item.nextElementSibling;
					if(item.firstElementChild.checked) {
						hasChecked = true;
						break;
					}
				} while (item.nextElementSibling?.classList.contains("submenu-item"));

				if(!hasChecked) {
					childlessIds.push(parents[i].firstElementChild.getAttribute("data-id"));
				}
			}
		}
		return childlessIds;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function closeCustomContextMenuBox(bApply = false) {

		m_elmCustomCtxMenuBox.style.display = "none";
		document.documentElement.style.overflow = "";

		const checkBoxes = m_elmCustomCtxMenuBox.querySelectorAll(".ctxMenuItemCheckbox");
		checkBoxes.forEach(cb => cb.removeEventListener("blur", onBlurCustomContextMenuBox));

		m_elmCustomCtxMenuBox.removeEventListener("click", onClickCustomContextMenuBox);
		m_elmCustomCtxMenuBox.removeEventListener("keydown", onKeyDownCustomContextMenuBox);
		m_elmCustomCtxMenuBox.removeEventListener("blur", onBlurCustomContextMenuBox);

		if(typeof(m_funcResolveGetCustomCtxMenu) === "function") {

			if(bApply) {
				let uncheckedItemIds = Array.from(checkBoxes).filter(cb => !cb.checked).map(cb => cb.getAttribute("data-id"));
				uncheckedItemIds = uncheckedItemIds.concat(getChildlessCustomContextMenuParentSubmenuItems());	// a parent item that all its children are unchecked is considered unchecked
				m_funcResolveGetCustomCtxMenu(uncheckedItemIds);
			} else {
				m_funcResolveGetCustomCtxMenu(null);
			}
		}
		m_funcResolveGetCustomCtxMenu = null;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function toggleCheckboxesOnKeyEvent(checkbox, event) {
		if(event.shiftKey) {
			const bChecked = !checkbox.checked;
			m_elmCustomCtxMenuBox.querySelectorAll(".ctxMenuItemCheckbox").forEach(cb => cb.checked = bChecked);
			handleCustomContextMenuSubmenuItemsState();
		} else if(event.ctrlKey) {
			m_elmCustomCtxMenuBox.querySelectorAll(".ctxMenuItemCheckbox").forEach(cb => cb.checked = !cb.checked);
			handleCustomContextMenuSubmenuItemsState();
		} else {
			checkbox.checked = !checkbox.checked;
			handleCustomContextMenuSubmenuItemsState([checkbox.parentElement]);
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickCustomContextMenuBox(event) {
		if(event.target.classList.contains("ctxMenuItemContainer")) {		// the label element was clicked
			event.preventDefault();
			toggleCheckboxesOnKeyEvent(event.target.querySelector(".ctxMenuItemCheckbox"), event);
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onKeyDownCustomContextMenuBox(event) {
		if( ["Enter","NumpadEnter"].includes(event.code) ) {
			closeCustomContextMenuBox(true);
		} else if("Escape" === event.code) {
			closeCustomContextMenuBox();
		} else if("Space" === event.code) {

			if(event.target.classList.contains("ctxMenuItemCheckbox")) {	// if a checkbox is focused while holding the Shift key
				event.preventDefault();
				toggleCheckboxesOnKeyEvent(event.target, event);
			}
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onBlurCustomContextMenuBox(event) {
		if( !m_ignoreFocusBlur && !m_elmCustomCtxMenuBox.contains(event.relatedTarget) ) {
			closeCustomContextMenuBox(true);
		}
	}

	//==================================================================================
	//=== Message Box functions
	//==================================================================================

	////////////////////////////////////////////////////////////////////////////////////
	function showMessageBox(msgCaption, msgText, callbackOnCloseBox = null) {

		m_funcOnCloseMessageBox = callbackOnCloseBox;

		if(!!!m_elmMessageBox) {
			m_elmMessageBox = document.getElementById("messageBox");
			m_elmBtnMessageBoxOK = document.getElementById("btnMessageBoxOK");
		}

		document.getElementById("messageBoxCaption").textContent = msgCaption;
		document.getElementById("messageBoxText").textContent = msgText;

		m_elmMessageBox.addEventListener("keydown", onKeyDownMessageBox);
		m_elmBtnMessageBoxOK.addEventListener("click", onClickBtnMessageBoxOK);

		placePageOverlay(true);
		m_elmMessageBox.style.display = "block";
		document.documentElement.style.overflow = "hidden";
		m_elmMessageBox.style.color = ([i18n("js_prefsMsgBoxCaptionError"), i18n("js_prefsMsgBoxCaptionWarning")].includes(msgCaption) ? "#db0000" : "");

		m_elmBtnMessageBoxOK.focus();
	}

	////////////////////////////////////////////////////////////////////////////////////
	function closeMessageBox() {

		placePageOverlay(false);
		m_elmMessageBox.style.display = "none";
		document.documentElement.style.overflow = "";

		m_elmMessageBox.removeEventListener("keydown", onKeyDownMessageBox);
		m_elmBtnMessageBoxOK.removeEventListener("click", onClickBtnMessageBoxOK);

		if(typeof(m_funcOnCloseMessageBox) === "function") {
			m_funcOnCloseMessageBox();
		}
		m_funcOnCloseMessageBox = null;
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onKeyDownMessageBox(event) {
		if(["Escape","Enter","NumpadEnter","Space"].includes(event.code)) {
			closeMessageBox();
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function onClickBtnMessageBoxOK(event) {
		closeMessageBox();
	}

	//==================================================================================
	//=== Misc. functions
	//==================================================================================

	////////////////////////////////////////////////////////////////////////////////////
	function getUserFontNameTagOptionText(fontName) {
		const MAX_FONT_NAME_LENGTH = 24;
		if(fontName.length > MAX_FONT_NAME_LENGTH) {
			return i18n("js_prefsOptionUserCustomFont", fontName.substring(0, MAX_FONT_NAME_LENGTH).trim() + "…");
		} else {
			return i18n("js_prefsOptionUserCustomFont", fontName);
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function getEveryDayAtTagOptionText(value) {
		const TXT_TAG_OPTION_EVERY_DAY_AT = i18n("htm_prefsScheduleEveryDayAt").replace("…", " ").toLowerCase().replace(/^[a-z]/g, x => x.toUpperCase());	// replace ellipsis with space and capitalize first letter
		return TXT_TAG_OPTION_EVERY_DAY_AT + formatTimeToLocalShortString(value);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function setVariousElementsTitles() {

		const manifest = browser.runtime.getManifest();
		document.getElementById("webExtNameVersion").textContent = `${manifest.name} ${manifest.version}`;

		const txtHelpInfoCheckFeedMethod = i18n("htm_prefsTipTitleFeedRefreshMethod");
		let re, found, items = m_elmCheckFeedsMethod.children;

		for(let i=0, len=items.length; i<len; i++) {

			re = new RegExp("\\b" + items[i].textContent + "\\b[^A-Z]*([A-Z].+\\.)\\s?$", "m");
			found = txtHelpInfoCheckFeedMethod.match(re);

		 	if( !!found && !!found[1] ) {
		 		items[i].title = found[1];
			}
		}

		let label, color;
		for(let i=0, len=m_elmRadioIconsColors.length; i<len; ++i) {
			label = m_elmRadioIconsColors[i].nextElementSibling;
			color = Global.SIDEBAR_ICONS_COLOR_PAIR(m_elmRadioIconsColors[i].value).color;
			label.firstElementChild.style.fill = color;
			label.title = colorInputTitle(color);
		}

		// to prevent undesirable flash effect on page load the transition duration, that was set to zero in the CSS, is now set to normal value
		setTimeout(() => document.documentElement.style.setProperty("--transition-duration-flash", "0.2s"), 230);	// timeout a little more then 200ms to ensure that all flashing is done
	}

	////////////////////////////////////////////////////////////////////////////////////
	function colorInputTitle(colorValue) {
		if(/^#[a-fA-F0-9]{6}$/.test(colorValue)) {
			return `${i18n("js_prefsColorRGBnotation")} rgb(${colorValue.replace("#", "").match(/.{2}/g).map(x => parseInt(x, 16)).join(", ")})\n` +
					`${i18n("js_prefsColorHTMLnotation")} ${colorValue.toLowerCase()}`;
		}
		return "";
	}

	////////////////////////////////////////////////////////////////////////////////////
	function setColorInput(elm, color) {
		elm.value = color;
		elm.title = colorInputTitle(color);
	}

	////////////////////////////////////////////////////////////////////////////////////
	function broadcastPreferencesUpdated(details, payload = undefined) {
		browser.runtime.sendMessage({
			id: Global.MSG_ID_PREFERENCES_CHANGED,
			details: details,
			payload: payload,
	 	});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function flashCustomCSSImportButton() {
		document.getElementById("labelForImportCustomCSSSource").classList.toggle("flash", (m_elmUseCustomCSSFeedPreview.checked && m_elmBtnEditCSSSource.disabled));
	}

	////////////////////////////////////////////////////////////////////////////////////
	function cssFileValidator(cssFile) {

		const MIN_FILE_BYTE_SIZE = 0;
		const MAX_FILE_BYTE_SIZE = 65536;	// 64bk

		return new Promise((resolve, reject) => {

			if( !(cssFile instanceof File) ) {
				// Error.message for the MessageBox and Error.cause for the console log
				reject(new Error(i18n("js_prefsCssErrorNotFileObject"), { cause: "Not a File object" }));
			} else if(cssFile.size === MIN_FILE_BYTE_SIZE) {
				reject(new Error(i18n("js_prefsCssErrorFileEmpty"), { cause: "File is empty" }));
			} else if(cssFile.size > MAX_FILE_BYTE_SIZE) {
				reject(new Error(i18n("js_prefsCssErrorFileTooLarge", slUtil.asPrettyByteSize(MAX_FILE_BYTE_SIZE)), { cause: "File too large" }));
			} else {

				let reader = new FileReader();

				reader.onerror = (event) => {
					console.log("[Sage-Like]", "FileReader error", event);
					reject(new Error(i18n("js_prefsCssErrorFileReaderError"), { cause: "FileReader error" }));
				};

				reader.onload = (event) => {

					let source = event.target.result.replace(/\r\n?/g, "\n");	// css source will be saved in prefs w/o CR, replaced by \n

					if(source.length === 0) {
						reject(new Error(i18n("js_prefsCssErrorFileNoTextContent"), { cause: "File has no text content" }));
					} else {

						let resolveObj = { source: source };

						// check for URLs to remote resources
						let doc = document.implementation.createHTMLDocument();
						let head = document.createElement("head");
						let style = document.createElement("style");

						style.textContent = source;

						head.appendChild(style);
						doc.body.appendChild(head);

						let hasStyleRule = false;
						let rules = style.sheet.cssRules;
						let lenRules = rules.length;
						let rxRemoteURI = /\b(https?|ftp|file):\/*[^\s]+/im;

						if(lenRules > 0) {

							for(let i=0; i<lenRules; i++) {
								if( !(rules[i] instanceof CSSNamespaceRule) ) {
									hasStyleRule = true;
									if(rules[i].cssText.match(rxRemoteURI)) {
										resolveObj["warning"] = i18n("js_prefsCssWarningRemoteURL");
										break;
									}
								}
							}
							if(!hasStyleRule) resolveObj["warning"] = i18n("js_prefsCssWarningNoStyleRules");

						} else {
							resolveObj["warning"] = i18n("js_prefsCssWarningNoRules");
						}
						resolve(resolveObj);

						// Redundent: But I would like to help the GC to get the point as soon as possible
						head.removeChild(style);
						doc.body.removeChild(head);
						doc = head = style = rules = null;
					}
				};
				reader.readAsText(cssFile);
			}
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function ifNotepadWindowIsClosed() {
		return new Promise((resolve, reject) => {
			browser.windows.get(m_winIdNotepad[0]).then(() => {
				let msg = i18n("js_prefsNotepadEditorOpen");
				let funcOnCloseBox = () => browser.windows.update(m_winIdNotepad[0], { focused: true }).catch(() => {});
				showMessageBox(i18n("js_prefsMsgBoxCaptionError"), msg, funcOnCloseBox);
				reject();
			}).catch(() => {
				resolve();
			});
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function setSingleBlockMode(idPrefBlock) {
		let blocks = document.getElementsByClassName("prefBlock");
		for(let i=0, len=blocks.length; i<len; i++) {
			blocks[i].style.display = (blocks[i].id === idPrefBlock) ? "block" : "none";
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function formatTimeToLocalShortString(value = "00:00") {
		const [hours, minutes] = value.split(":").map(x => parseInt(x));
		const date = new Date();
		date.setHours(hours, minutes, 0, 0);
		return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	////////////////////////////////////////////////////////////////////////////////////
	function placePageOverlay(bSetOverlay, bShowBusyText = false) {

		if(bSetOverlay) {

			m_elmPageOverlay.textContent = "";
			m_elmPageOverlay.style.display = "block";
			document.querySelectorAll(".navigationBar, .mainContent").forEach((e) => e.style.filter = "blur(4px)");
			document.documentElement.style.overflow = "hidden";

			// delay the display of text to avoid flickering when the wait is short
			if(bShowBusyText) {
				setTimeout(() => m_elmPageOverlay.textContent = i18n("js_prefsProcessingBusyMessage"), 120);
			}

		} else {

			m_elmPageOverlay.style.display = "none";
			document.querySelectorAll(".navigationBar, .mainContent").forEach((e) => e.style.filter = "");
			document.documentElement.style.overflow = "";
		}
	}

	////////////////////////////////////////////////////////////////////////////////////
	function hiddenPref_animatedSlideDownPanel(animate = true) {
		// do not change this preference while any slide-down panel is visible (down)
		browser.runtime.sendMessage({ id: Global.MSG_ID_CLOSE_ALL_SIDEBAR_PANELS }).then(() => {
			// wait a little to make sure all transitions were completed
			slUtil.sleep(450).then(() => {
				prefs.setAnimatedSlideDownPanel(!!animate).then(() => {
					broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_ANIMATED_SLIDE_DOWN_PANEL);
				});
			});
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function hiddenPref_strictRSSContentTypes(strict = true) {
		console.log("[Sage-Like]", "WARNING: The result of setting this preference to 'False' is that Sage-Like will treat nearly any XML file as an RSS feed and attempt to display it with Feed Preview.");
		prefs.setStrictRssContentTypes(!!strict).then(() => {
			broadcastPreferencesUpdated(Global.MSGD_PREF_CHANGE_STRICT_RSS_CONTENT_TYPES);
		});
	}

	////////////////////////////////////////////////////////////////////////////////////
	function hiddenPref_singleBlockModeInPrefsPage(singleBlockMode = false) {
		prefs.setSingleBlockModeInPrefsPage(!!singleBlockMode).then(() => browser.tabs.reload() );
	}

	return {
		set animated_slide_down_panel(val) { hiddenPref_animatedSlideDownPanel(val); },
		get animated_slide_down_panel() { prefs.getAnimatedSlideDownPanel().then(val => console.log("animated_slide_down_panel =", val)); },

		set strict_rss_content_types(val) { hiddenPref_strictRSSContentTypes(val); },
		get strict_rss_content_types() { prefs.getStrictRssContentTypes().then(val => console.log("strict_rss_content_types =", val)); },

		set single_block_mode_in_prefs_page(val) { hiddenPref_singleBlockModeInPrefsPage(val); },
		get single_block_mode_in_prefs_page() { prefs.getSingleBlockModeInPrefsPage().then(val => console.log("single_block_mode_in_prefs_page =", val)); },
	}
})();
