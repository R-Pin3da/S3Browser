import { BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { v4 as uuidv4 } from 'uuid'
import icon from '../../resources/icon.png?asset'

// Map windowId → BrowserWindow for browser windows
const browserWindows = new Map<string, BrowserWindow>()

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 900,
    height: 650,
    minWidth: 700,
    minHeight: 500,
    show: false,
    autoHideMenuBar: true,
    title: 'S3 Browser',
    ...(process.platform === 'linux' ? { icon } : {}),
    ...(process.platform === 'win32' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  win.on('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  loadURL(win, '/')
  return win
}

export function openConnectionWindow(connectionId: string): string {
  const windowId = uuidv4()

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'S3 Browser — Explorer',
    ...(process.platform === 'linux' ? { icon } : {}),
    ...(process.platform === 'win32' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  win.on('ready-to-show', () => win.show())
  win.on('closed', () => browserWindows.delete(windowId))

  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  loadURL(win, `/browser/${connectionId}/${windowId}`)
  browserWindows.set(windowId, win)

  return windowId
}

export function getWindowById(windowId: string): BrowserWindow | undefined {
  return browserWindows.get(windowId)
}

function loadURL(win: BrowserWindow, path: string): void {
  if (process.env.NODE_ENV === 'development' && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'] + '#' + path)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash: path })
  }
}
