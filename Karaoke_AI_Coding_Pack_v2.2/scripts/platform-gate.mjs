// Legacy CLI forwards to the actual M6 packager. No installer success stub.
if(process.argv[2]==='windows')await import('./package-win.mjs');else {console.error('Unknown platform packaging target');process.exitCode=2;}
