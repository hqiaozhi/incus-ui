SHELL := /bin/bash
NAME := incus-ui
VERSION := $(shell sed -n 's/^version = "\([^"]*\)"/\1/p' Cargo.toml | head -n 1)
RELEASE := 1
DIST := dist
WEB_DIR := web

TARGETS := \
	x86_64-unknown-linux-gnu:linux:amd64 \
	aarch64-unknown-linux-gnu:linux:arm64 \
	x86_64-apple-darwin:darwin:amd64 \
	aarch64-apple-darwin:darwin:arm64 \
	x86_64-pc-windows-gnu:windows:amd64

.PHONY: all web-install web-check web-build build check test fmt run dev-web dist clean

all: dist

web-install:
	cd $(WEB_DIR) && pnpm install --frozen-lockfile

web-check:
	cd $(WEB_DIR) && pnpm format:check && pnpm lint && pnpm typecheck && pnpm test

web-build:
	cd $(WEB_DIR) && pnpm build

build: web-build
	cargo build --release

check:
	cargo fmt --check
	cargo clippy --all-targets --all-features -- -D warnings
	cargo test
	$(MAKE) web-check

test:
	cargo test
	cd $(WEB_DIR) && pnpm test

fmt:
	cargo fmt
	cd $(WEB_DIR) && pnpm format

run: build
	./target/release/$(NAME)

dev-web:
	cd $(WEB_DIR) && pnpm dev

dist: web-build
	rm -rf $(DIST)
	mkdir -p $(DIST)
	@set -euo pipefail; \
	for entry in $(TARGETS); do \
		IFS=: read -r triple os arch <<< "$$entry"; \
		echo "==> cargo zigbuild --release --target $$triple"; \
		cargo zigbuild --release --target $$triple; \
		ext=""; if [ "$$os" = "windows" ]; then ext=".exe"; fi; \
		cp "target/$$triple/release/$(NAME)$$ext" "$(DIST)/$(NAME)-$(VERSION)-$$os-$$arch$$ext"; \
	done
	@set -euo pipefail; \
	work="$(DIST)/.packaging"; mkdir -p "$$work"; \
	for arch in amd64 arm64; do \
		if [ "$$arch" = "amd64" ]; then rpm_arch=x86_64; else rpm_arch=aarch64; fi; \
		cfg="$$work/nfpm-$$arch.yaml"; \
		printf '%s\n' \
			"name: $(NAME)" \
			"arch: $$arch" \
			"platform: linux" \
			"version: $(VERSION)" \
			"release: \"$(RELEASE)\"" \
			"section: admin" \
			"priority: optional" \
			"maintainer: incus-ui maintainers" \
			"description: Incus UI web console and mTLS proxy" \
			"contents:" \
			"  - src: $(CURDIR)/$(DIST)/$(NAME)-$(VERSION)-linux-$$arch" \
			"    dst: /usr/bin/$(NAME)" \
			"    file_info:" \
			"      mode: 0755" \
			"  - src: $(CURDIR)/$(WEB_DIR)/dist" \
			"    dst: /usr/share/incus-ui/web" \
			> "$$cfg"; \
		nfpm package --config "$$cfg" --packager deb --target "$(DIST)/$(NAME)_$(VERSION)_$$arch.deb"; \
		nfpm package --config "$$cfg" --packager rpm --target "$(DIST)/$(NAME)-$(VERSION)-$(RELEASE).$$rpm_arch.rpm"; \
	done
	@set -euo pipefail; \
	work="$(DIST)/.packaging"; mkdir -p "$$work"; \
	wxs="$$work/$(NAME).wxs"; refs="$$work/refs.xml"; : > "$$refs"; \
	exe="$(DIST)/$(NAME)-$(VERSION)-windows-amd64.exe"; \
	printf '%s\n' \
		'<Wix xmlns="http://schemas.microsoft.com/wix/2006/wi">' \
		'  <Product Id="*" Name="Incus UI" Language="1033" Version="$(VERSION)" Manufacturer="incus-ui" UpgradeCode="b7e2e277-e3fe-4229-89fd-9f4785c74470">' \
		'    <Package InstallerVersion="405" Compressed="yes" InstallScope="perMachine"/>' \
		'    <Media Id="1" Cabinet="incus-ui.cab" EmbedCab="yes"/>' \
		'    <Directory Id="TARGETDIR" Name="SourceDir">' \
		'      <Directory Id="ProgramFiles64Folder">' \
		'        <Directory Id="INSTALLDIR" Name="Incus UI">' \
		'          <Component Id="MainExe" Guid="79fd7daf-2641-456d-849f-de717f2ff0db">' \
		"            <File Id=\"IncusUiExe\" Name=\"$(NAME).exe\" Source=\"$$exe\" KeyPath=\"yes\"/>" \
		'          </Component>' \
		'          <Directory Id="WEBDIR" Name="web">' \
		'            <Directory Id="WEBDISTDIR" Name="dist">' \
		'              <Component Id="WebIndex" Guid="5532461c-c1e7-4bbc-85d8-d5430ff65f56">' \
		"                <File Id=\"WebIndexFile\" Name=\"index.html\" Source=\"$(WEB_DIR)/dist/index.html\" KeyPath=\"yes\"/>" \
		'              </Component>' \
		'              <Directory Id="ASSETSDIR" Name="assets">' \
		> "$$wxs"; \
	i=0; \
	for file in $(WEB_DIR)/dist/assets/*; do \
		i=$$((i + 1)); \
		name=$$(basename "$$file"); \
		printf '                <Component Id="Asset%s" Guid="*"><File Id="AssetFile%s" Name="%s" Source="%s" KeyPath="yes"/></Component>\n' "$$i" "$$i" "$$name" "$$file" >> "$$wxs"; \
		printf '      <ComponentRef Id="Asset%s"/>\n' "$$i" >> "$$refs"; \
	done; \
	printf '%s\n' \
		'              </Directory>' \
		'            </Directory>' \
		'          </Directory>' \
		'        </Directory>' \
		'      </Directory>' \
		'    </Directory>' \
		'    <Feature Id="Main" Title="Incus UI" Level="1">' \
		'      <ComponentRef Id="MainExe"/>' \
		'      <ComponentRef Id="WebIndex"/>' \
		>> "$$wxs"; \
	cat "$$refs" >> "$$wxs"; \
	printf '%s\n' '    </Feature>' '  </Product>' '</Wix>' >> "$$wxs"; \
	wixl -o "$(DIST)/$(NAME)-$(VERSION)-amd64.msi" "$$wxs"
	@set -euo pipefail; \
	work="$(DIST)/.packaging"; mkdir -p "$$work"; \
	for arch in amd64 arm64; do \
		stage="$$work/dmg-$$arch"; \
		mkdir -p "$$stage/web"; \
		cp "$(DIST)/$(NAME)-$(VERSION)-darwin-$$arch" "$$stage/$(NAME)"; \
		chmod 0755 "$$stage/$(NAME)"; \
		cp -R "$(WEB_DIR)/dist" "$$stage/web/dist"; \
		ln -s /Applications "$$stage/Applications"; \
		hdiutil create -volname "Incus UI" -srcfolder "$$stage" -ov -format UDZO "$(DIST)/$(NAME)-$(VERSION)-$$arch.dmg" > /dev/null; \
	done; \
	rm -rf "$(DIST)/.packaging"

clean:
	cargo clean
	rm -rf $(DIST) $(WEB_DIR)/dist $(WEB_DIR)/coverage
