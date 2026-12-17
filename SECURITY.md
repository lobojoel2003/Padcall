# Security policy

## Supported versions

Security fixes go into the latest minor release. Upgrade with the release tarball
or the `latest` Docker image.

## Reporting a vulnerability

Please report vulnerabilities privately through
[GitHub security advisories](https://github.com/lobojoel2003/Padcall/security/advisories/new)
rather than in a public issue. Include the version (shown at the bottom of every page)
and steps to reproduce. You should get a reply within a week.

## Deployment notes

- Padcall is designed for a closed field network. Set an officer PIN before the
  first launch; without one, anyone on the network can use the officer pages.
- Do not expose the field computer directly to the internet.
- The self-signed certificate made by the installer only protects traffic on the
  field network; accept it on officer tablets only.
