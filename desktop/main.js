// desktop/main.js — Application Windows (.exe) CaméléMots via Electron
// Partage 100 % du code UI et moteur depuis ../web/
const path = require('path');
const { app, BrowserWindow, ipcMain, shell } = require('electron');

const PROTOCOL = 'camelemots';
let mainWindow = null;
let pendingDeepLink = null;

// Enregistrer le protocole camelemots:// pour le retour Google OAuth2 sur Windows
if (process.defaultApp) {
    if (process.argv.length >= 2) {
        app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
    }
} else {
    app.setAsDefaultProtocolClient(PROTOCOL);
}

function extractDeepLink(argv) {
    return (argv || []).find((arg) => typeof arg === 'string' && arg.startsWith(`${PROTOCOL}://`)) || null;
}

function forwardDeepLink(url) {
    if (!url) return;
    if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
        mainWindow.webContents.send('auth-callback', url);
    } else {
        pendingDeepLink = url;
    }
}

// Empêcher l'ouverture de 2 fenêtres lors du retour OAuth2 Windows (camelemots://...)
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', (_event, commandLine) => {
        const deepLink = extractDeepLink(commandLine);
        if (deepLink) {
            forwardDeepLink(deepLink);
        } else if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });

    app.whenReady().then(() => {
        createMainWindow();

        const initialLink = extractDeepLink(process.argv);
        if (initialLink) {
            pendingDeepLink = initialLink;
        }
    });
}

function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 780,
        minHeight: 560,
        title: 'CaméléMots — Atelier de lecture adaptée',
        icon: path.join(__dirname, '..', 'web', 'assets', 'logo.png'),
        autoHideMenuBar: true,
        backgroundColor: '#F4F6FA',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });

    // Charge directement l'interface partagée ../web/index.html
    mainWindow.loadFile(path.join(__dirname, '..', 'web', 'index.html'));

    mainWindow.webContents.on('did-finish-load', () => {
        if (pendingDeepLink) {
            mainWindow.webContents.send('auth-callback', pendingDeepLink);
            pendingDeepLink = null;
        }
    });

    // Ouvrir tout lien externe (Google OAuth2, Stripe Checkout) dans le navigateur système
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) {
            shell.openExternal(url);
        }
        return { action: 'deny' };
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

ipcMain.handle('open-external', (_event, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        return shell.openExternal(url);
    }
    return false;
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
    }
});
