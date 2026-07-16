# Extension Icons

This directory should contain the following icon files:

- `icon16.png` - 16x16 pixels
- `icon32.png` - 32x32 pixels
- `icon48.png` - 48x48 pixels
- `icon128.png` - 128x128 pixels

## Generating Icons

You can generate PNG icons from the provided `icon.svg` file using an online converter or tools like:

1. **Online**: https://cloudconvert.com/svg-to-png
   - Upload `icon.svg`
   - Set dimensions (16, 32, 48, 128)
   - Download as PNG

2. **ImageMagick** (command line):
```bash
convert icon.svg -resize 16x16 icon16.png
convert icon.svg -resize 32x32 icon32.png
convert icon.svg -resize 48x48 icon48.png
convert icon.svg -resize 128x128 icon128.png
```

3. **Inkscape** (command line):
```bash
inkscape icon.svg -w 16 -h 16 -o icon16.png
inkscape icon.svg -w 32 -h 32 -o icon32.png
inkscape icon.svg -w 48 -h 48 -o icon48.png
inkscape icon.svg -w 128 -h 128 -o icon128.png
```

## Design Guidelines

The icon design represents:
- Central circle: Recording dot
- Outer ring: Target/focus element
- Cross lines: Precision and accuracy
- Blue color: Trust and technology

For extension store submission, ensure icons follow browser-specific guidelines:
- Chrome Web Store: https://developer.chrome.com/docs/webstore/images/
- Firefox Add-ons: https://extensionworkshop.com/documentation/develop/firefox-addon-distribution/
