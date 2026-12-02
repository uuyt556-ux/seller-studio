/* ==========================================================================
   셀러부스트 AI v2.0 — preload (contextBridge)
   웹 UI는 window.electronAPI 가 있을 때만 PC 기능을 쓴다.
   ========================================================================== */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  getDiskSpace: function () { return ipcRenderer.invoke('sys:disk'); },
  info: function () { return ipcRenderer.invoke('app:info'); },
  openProjectsFolder: function () { return ipcRenderer.invoke('shell:open-projects'); },
  saveProjectFile: function (payload) { return ipcRenderer.invoke('file:save-project', payload); },
  saveProjectRecord: function (rec) { return ipcRenderer.invoke('file:project-record', rec); },
  convertToMp4: function (payload) { return ipcRenderer.invoke('media:to-mp4', payload); },
  detectSilence: function (payload) { return ipcRenderer.invoke('media:silence', payload); }
});
