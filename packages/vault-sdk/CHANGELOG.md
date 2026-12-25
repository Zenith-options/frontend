# Changelog

## [0.2.0](https://github.com/Zenith-options/frontend/compare/vault-sdk-v0.1.0...vault-sdk-v0.2.0) (2026-12-25)


### Features

* **vault-sdk:** add configurable request timeout to client ([ad34c8e](https://github.com/Zenith-options/frontend/commit/ad34c8e5f7a8c82e6b388fe9aa7445a9f7544fb8))


### Bug Fixes

* **#523,#524,#526:** address validation, zero-quantity guard, chain n… ([0959069](https://github.com/Zenith-options/frontend/commit/095906984b132ae34de78a7c9e9fc232d95df411))
* **#523,#524,#526:** address validation, zero-quantity guard, chain no-quote placeholder ([5bbdb68](https://github.com/Zenith-options/frontend/commit/5bbdb68c6035f861754326266559295a0d22a834))
* propagate write errors, missing-schema logs, and backend-outage … ([4a05563](https://github.com/Zenith-options/frontend/commit/4a05563a9073367725329a5938629b9a45c0c983))
* reject non-JSON responses with typed error +3 more ([5f59ce6](https://github.com/Zenith-options/frontend/commit/5f59ce6ce6a888c58aba070ebcc8250034c5279a))
* retry idempotent vault SDK GET requests on transient 5xx ([#422](https://github.com/Zenith-options/frontend/issues/422)) ([14ac44d](https://github.com/Zenith-options/frontend/commit/14ac44d15ad1f022d04c776a7e48f4d00eb264e3))
* throw typed error on non-JSON response body +3 more ([ec5f997](https://github.com/Zenith-options/frontend/commit/ec5f997f1af5eebc389bfe6988fe06788652cf14))
* **trade-ticket,vault-sdk,health,flags:** distinguish errors, honour Retry-After, probe backend, handle non-JSON ([089d62e](https://github.com/Zenith-options/frontend/commit/089d62e2ffaa498d8ed8d8c89d1ed02ccbb0974f))
* **trade-ticket,vault-sdk,health,flags:** distinguish errors, honour Retry-After, probe backend, handle non-JSON ([52abe7e](https://github.com/Zenith-options/frontend/commit/52abe7e2db8a15375326342ceb625973913038ef))
* validate empty address, zero qty, missing title, blank chain cel… ([c537f79](https://github.com/Zenith-options/frontend/commit/c537f79d605fb64bef45321aac168cb22293d96a))
* validate empty address, zero qty, missing title, blank chain cells ([#523](https://github.com/Zenith-options/frontend/issues/523)-[#526](https://github.com/Zenith-options/frontend/issues/526)) ([20ca80c](https://github.com/Zenith-options/frontend/commit/20ca80c0aa955a9cfb89041ec151809a513ae569))
* **vault-sdk:** include response body in HTTP errors ([6396a36](https://github.com/Zenith-options/frontend/commit/6396a3682170569e983aebcc07a848cc6a551a77))
* **vault-sdk:** reject amounts with more than 7 decimals ([9d09556](https://github.com/Zenith-options/frontend/commit/9d095569c4c1d623d087fe79f6ea1f69330fc3fe)), closes [#442](https://github.com/Zenith-options/frontend/issues/442)
* **vault-sdk:** reject non-JSON responses with typed error ([03cc383](https://github.com/Zenith-options/frontend/commit/03cc383bcc4bb4e9d8a11593c8245bf13a546dcd)), closes [#439](https://github.com/Zenith-options/frontend/issues/439)
* **vault-sdk:** reject non-positive amounts in the validator ([673b8bd](https://github.com/Zenith-options/frontend/commit/673b8bda5d935c799a4ea142c61c6785629a3f70))
* **vault-sdk:** throw typed error on non-JSON response body ([e8baf06](https://github.com/Zenith-options/frontend/commit/e8baf06a2a51cc8d03bc5a13300e14aa9cfe280b)), closes [#433](https://github.com/Zenith-options/frontend/issues/433)
