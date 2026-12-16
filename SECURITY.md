# Security

Report suspected vulnerabilities in 3.0.x through [GitHub private vulnerability reporting](https://github.com/bitJackLabs/bitjacklabs-signature/security/advisories/new). Keep sensitive details out of public issues. Include the version, browser and a minimal reproduction with synthetic data. Omit credentials, private URLs and personal information.

Set a trusted absolute HTTPS link in the HTML. The runtime checks for absolute HTTP or HTTPS URLs and applies new-tab isolation. The site controls the destination, canvas host and stacking order. Keep imported data separate from those decisions.

The Lab parses visual settings locally and validates the complete object before applying it. Treat presets as untrusted input. Check motion, contrast and resource use before publishing. Keep the site's content security policy in place and use external initialization where required.

The component requires no remote scripts, analytics or uploads. No formal security certification is implied.
