mergeInto(LibraryManager.library, {
  LoboWebRenderScale: function () {
    return window.loboRenderScale || 1;
  },
  LoboWebResolutionMode: function () {
    return window.loboResolutionMode || 0;
  },
  LoboSaveWebResolutionMode: function(mode) {
    try {
      if(mode<0 || mode>2) return 0;
      window.localStorage.setItem('lobo.renderMode',String(mode));
      return 1;
    } catch (_) { return 0; }
  },
  LoboRestartWebPlayer: function () { window.location.reload(); },
  LoboOpenRoomInvite: function (codePtr) {
    try { return window.loboOpenRoomInvite(UTF8ToString(codePtr)) ? 1 : 0; }
    catch (_) { return 0; }
  }
});
