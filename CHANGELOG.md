# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Breaking Changes

- feat(card)!: add the new header and the views [cf49794](https://github.com/homelab-alpha/dynamis/commit/cf49794eeb4cd9d5e1155077b10cd0c05cae359c) by [@homelab-alpha](https://github.com/homelab-alpha)
  - the views Data, API, and Help are off by default, and the options of the modes and the installation have no effect any more.
- feat(card)!: add the wall display [cc38c42](https://github.com/homelab-alpha/dynamis/commit/cc38c426c1471e06f0664d8c2c79db495b7b73cf) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat!: end the support of older versions [3c55d84](https://github.com/homelab-alpha/dynamis/commit/3c55d84f4284b6635baf7bf30673e1f251b17c4a) by [@homelab-alpha](https://github.com/homelab-alpha)

### Added

- feat(card): add the tiles of the dashboard [782599d](https://github.com/homelab-alpha/dynamis/commit/782599df527da51efa092714a1022b40beca44cc) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add the street of today [52760df](https://github.com/homelab-alpha/dynamis/commit/52760df0c4332a7dbf6acf24ac7d872c1e13b784) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add homes and holidays [53b38e7](https://github.com/homelab-alpha/dynamis/commit/53b38e7de73e58081777c6bee39aa6525f49f02f) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add the new traces [73b0afe](https://github.com/homelab-alpha/dynamis/commit/73b0afe0bfa3c75060dd8022f3caf8a06fa1abc0) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): extend the lookup views [2848609](https://github.com/homelab-alpha/dynamis/commit/2848609781afea443cfd0c6c1fc12636e5c5b10d) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): show what stands out, and why [d7afe80](https://github.com/homelab-alpha/dynamis/commit/d7afe80a68a122d637af7f5b81b69e5f20b35719) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add pages to the visual editor [c7911e8](https://github.com/homelab-alpha/dynamis/commit/c7911e8980751b2e270179e90e1126b6ac6f4885) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(sensors): turn the DoD sensor off by default [7425248](https://github.com/homelab-alpha/dynamis/commit/7425248414cb08a560b83a9fe366b743439f3a60) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): show the traces per part [8fd8b69](https://github.com/homelab-alpha/dynamis/commit/8fd8b698a5d07c4cc60abb867c2ff75af0b52ad5) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): scroll through all traces [8f621cc](https://github.com/homelab-alpha/dynamis/commit/8f621cc65fb8daa53b4aea59f5093629271f939d) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(wall): add real size, grid, and bypass [9a0d3f3](https://github.com/homelab-alpha/dynamis/commit/9a0d3f33cf7c95a7fd616ffe47318329db7650cf) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): show the real weather [0464080](https://github.com/homelab-alpha/dynamis/commit/0464080dfbf3e5757bd03dc38967044876ee9ffa) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(dashboard): show a device on the bypass [8ff2893](https://github.com/homelab-alpha/dynamis/commit/8ff2893298ba7b43b983655daef481c580a2b799) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(traces): zoom in to the seconds [056c696](https://github.com/homelab-alpha/dynamis/commit/056c6969077436ff6b137d7be05ae3106c23435e) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(wall): show the inverters of the roof [f41e061](https://github.com/homelab-alpha/dynamis/commit/f41e061a061ef2ac6e2fe07f8adc21caff993f93) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(wall): show where the power goes [3623c45](https://github.com/homelab-alpha/dynamis/commit/3623c4567a3386bb50e7c2f47b51e35a79a974d0) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): sign in with HTTP Digest [19c5567](https://github.com/homelab-alpha/dynamis/commit/19c556772c7ddab17037e13aeada6cb61714cb01) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs(design): write own design guidelines [014d5ab](https://github.com/homelab-alpha/dynamis/commit/014d5ab5d466133f809dd196e51561b0471f501e) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs: describe the new dashboard [fea9312](https://github.com/homelab-alpha/dynamis/commit/fea93126a8463d6bd95cdef0af122f690d2bfe5b) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(claude): say where to find what [d08e109](https://github.com/homelab-alpha/dynamis/commit/d08e1094640c2a3b02325953ba62877d8aad506b) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs: sync the documentation with the code [a2f83ee](https://github.com/homelab-alpha/dynamis/commit/a2f83ee6a9fd020a7f09c6aa57c0d71f4abd00ba) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs: sync the documentation with the code [f87dd8d](https://github.com/homelab-alpha/dynamis/commit/f87dd8d878587aeb3ff10fefc6c43966e423ddba) by [@homelab-alpha](https://github.com/homelab-alpha)
- refactor: clean up the code [e1a9206](https://github.com/homelab-alpha/dynamis/commit/e1a9206c9e567f667175423f9c0fff43abbb3afd) by [@homelab-alpha](https://github.com/homelab-alpha)
- chore: test every line of the integration [2a53faf](https://github.com/homelab-alpha/dynamis/commit/2a53fafbe919243690e4dace0b19962722c7e67f) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(sensors): count the home in the efficiency [ec5af57](https://github.com/homelab-alpha/dynamis/commit/ec5af574a53fbc667249bc70eaedd2a3df41cdbc) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): keep the cells readable at low charge [87e7bf2](https://github.com/homelab-alpha/dynamis/commit/87e7bf28e2a4d15d2679160673d1b9f74e4e9790) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): compare only cells that do the same [9ed10cc](https://github.com/homelab-alpha/dynamis/commit/9ed10cc7b1de883b04ebf0f4933393221209d9fd) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): show small amounts of energy as a line [530eca2](https://github.com/homelab-alpha/dynamis/commit/530eca2da473ec88a66a46df3050b53f2100bcc4) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): keep the place on the page [b65ab93](https://github.com/homelab-alpha/dynamis/commit/b65ab93e38598f8f1392172ebd11b6e52abc6657) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(wall): keep the masts out of the home [3f03139](https://github.com/homelab-alpha/dynamis/commit/3f03139ee17128e4fe5185498e0667d718e152d3) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(wall): let the sky run behind the clock [fdcce76](https://github.com/homelab-alpha/dynamis/commit/fdcce768704e21ebeea21c2a321eeacef5979d3b) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(wall): show a power cut of the grid [69b48f3](https://github.com/homelab-alpha/dynamis/commit/69b48f3f696f341d3af85db8d8fdf262cc7874f8) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix: let the inverter test allow a wide font [7316fe9](https://github.com/homelab-alpha/dynamis/commit/7316fe9f9335262efb5e3aac6c5bbe1c54a6b4f2) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): keep the labels beside the line [3cd822a](https://github.com/homelab-alpha/dynamis/commit/3cd822aefca8c47bd09f8a8ac0995ab91e6d619a) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix: handle odd answers of the battery [1e2999b](https://github.com/homelab-alpha/dynamis/commit/1e2999badeffec2f6664d4cdd8e71aba16224506) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): show small power on the grid line [62341ca](https://github.com/homelab-alpha/dynamis/commit/62341ca683a5407b010f00702bb8dd761d3a1ad5) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.12.0] - 2026-12-31

### Added

- feat(integration): meet more of the quality scale [b0aa2c9](https://github.com/homelab-alpha/dynamis/commit/b0aa2c93bcfec967d0f90d31aa2c8162f71cadf9) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(deps): update js-yaml and Renovate config [e917259](https://github.com/homelab-alpha/dynamis/commit/e9172594919d027393016e615812549035f85c1b) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.11.0] - 2026-12-30

### Breaking Changes

- feat(integration)!: move and remove sensors [3b23eda](https://github.com/homelab-alpha/dynamis/commit/3b23edadb26ae48f147bb48ae766dda25be24987) by [@homelab-alpha](https://github.com/homelab-alpha)

### Added

- feat(integration): add the calculated sensors [5782487](https://github.com/homelab-alpha/dynamis/commit/5782487d62c15054e162eb4fc3521c5229ec3096) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): improve the sensor icons [01be4eb](https://github.com/homelab-alpha/dynamis/commit/01be4eb5841cf57942d825d9e4f567a589c9c5ea) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): show decimals of the cells [19239be](https://github.com/homelab-alpha/dynamis/commit/19239be598b8ca68fd1c390e40a8bfcf98ca5ddf) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs(roadmap): add a question about the power [5c3b266](https://github.com/homelab-alpha/dynamis/commit/5c3b2664e8b0c201824ca9c6da1384ae08b5ebcf) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(roadmap): finish v0.11.0 [2f888bc](https://github.com/homelab-alpha/dynamis/commit/2f888bce1d88b66edf77d3bc5d8a858273f84eee) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs: sync the documentation for v0.11.0 [c04eda8](https://github.com/homelab-alpha/dynamis/commit/c04eda84b23624dfac3cb6782ad4d8059f181f96) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(integration): move the bypass input [e2dcced](https://github.com/homelab-alpha/dynamis/commit/e2dccedb335f7c81d8ead2e12b83e67e0d0efdae) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(integration): correct the average power [261fd4e](https://github.com/homelab-alpha/dynamis/commit/261fd4e6edb4df7236b4295c4bd97a48da2c7e14) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(integration): name the solar power sensor [d816d6e](https://github.com/homelab-alpha/dynamis/commit/d816d6e122e517a7bb012d29424f6fef2cc52090) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): correct the note about tested keys [968bea9](https://github.com/homelab-alpha/dynamis/commit/968bea938a43dbf7f7f7ce3211a4a8fcb3052e4c) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.10.0] - 2026-12-30

### Added

- feat(integration): add devices with their facts [d59bf36](https://github.com/homelab-alpha/dynamis/commit/d59bf3656bcb211469c6df7badadc92c71e42569) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): add devices for the parts [7b4e938](https://github.com/homelab-alpha/dynamis/commit/7b4e9388bacf6b70b0d75122e67d3c893553dbc6) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): add a device for the bypass [9c3a736](https://github.com/homelab-alpha/dynamis/commit/9c3a736ff9661863f87555ee2938f2a306c1a706) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): add a device for the AC [666cbba](https://github.com/homelab-alpha/dynamis/commit/666cbba6d80150a3a35f441a229da0ddede16355) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs(roadmap): add v0.11.0 with calculated values [72131a8](https://github.com/homelab-alpha/dynamis/commit/72131a83e6f70543423bcd8628db8080e372af6c) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(integration): show the model of the devices [d19c48c](https://github.com/homelab-alpha/dynamis/commit/d19c48c0209ae07c00cc9f61842108986cad85c7) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.9.0] - 2026-12-30

### Added

- feat(integration): add logging at every level [ecb9762](https://github.com/homelab-alpha/dynamis/commit/ecb9762e4c2d6d611d2614f26cd261c83c1eaa25) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): add more facts to the manifest [49042bc](https://github.com/homelab-alpha/dynamis/commit/49042bc0ccb60d968ad92497f6c383c27d0e836c) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): follow the quality scale [4affbeb](https://github.com/homelab-alpha/dynamis/commit/4affbebd8a65cb2385c964d265b16a896b48897c) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(integration): find the battery by itself [e56d386](https://github.com/homelab-alpha/dynamis/commit/e56d3864f7bca3372697f05f71e1799c50495f00) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs: sync the documentation with the code [023fa54](https://github.com/homelab-alpha/dynamis/commit/023fa54b6941b494194961f707ed7ec1c576f2ce) by [@homelab-alpha](https://github.com/homelab-alpha)
- ci: set smoke test permissions per job [6881cc1](https://github.com/homelab-alpha/dynamis/commit/6881cc15fd773527566d81b61df18ea83a945ca2) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(branding): change the slogan [adb0b52](https://github.com/homelab-alpha/dynamis/commit/adb0b52f61d93fb59629ec4d3886f07d30522dc1) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(roadmap): tick the Marketplace install [2eea127](https://github.com/homelab-alpha/dynamis/commit/2eea1270aac1f1238aaf9eeeb5196272f7345c41) by [@homelab-alpha](https://github.com/homelab-alpha)
- ci: set lint permissions per job [5ec5a26](https://github.com/homelab-alpha/dynamis/commit/5ec5a260e7dd0c6bb875956b215645190f8f0a2a) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(roadmap): add v0.9.0 [57d96df](https://github.com/homelab-alpha/dynamis/commit/57d96df5c3e3128112aa492325dce037f40bac9f) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(readme): explain how to reload the browser [0b638c5](https://github.com/homelab-alpha/dynamis/commit/0b638c5416395e43ca400ba687e9b1b8f775792d) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs: sync the documentation for v0.9.0 [dc7cf31](https://github.com/homelab-alpha/dynamis/commit/dc7cf314ffe39e411acae79c8b7631ee9627bf2c) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(roadmap): tick the v0.6.0 battery test [781db12](https://github.com/homelab-alpha/dynamis/commit/781db122ad5ed5091c55f5a2528b544838052b32) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(roadmap): add a 24-hour debug test [d3057d0](https://github.com/homelab-alpha/dynamis/commit/d3057d0c3d5009f2c33c32fc441a0047c95c6e9f) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.8.0] - 2026-12-29

### Breaking Changes

- feat(integration)!: ship the card, drop RESTful [f3db42a](https://github.com/homelab-alpha/dynamis/commit/f3db42afc6e7519e7fd9e56000ec7725a63c9fad) by [@homelab-alpha](https://github.com/homelab-alpha)

### Added

- feat(integration): read the battery on a schedule [4eef197](https://github.com/homelab-alpha/dynamis/commit/4eef197b790704516cfd4a2b0e77d2e4a493b455) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(scripts): run the scanner on macOS [3bfc50e](https://github.com/homelab-alpha/dynamis/commit/3bfc50e2cb013b8be2ba94c1f3917756300fd3b0) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(sensors): show the state of solar inputs [dd19077](https://github.com/homelab-alpha/dynamis/commit/dd19077ef9fb59dd8eb1ba4afe6fdd824014398f) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.7.1] - 2026-12-29

### Changed

- docs(roadmap): plan the sensor fixes as v0.7.1 [c13868c](https://github.com/homelab-alpha/dynamis/commit/c13868cb201358252f382727914c8bab1b581c16) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(roadmap): move the MPPT codes to the backlog [08ab769](https://github.com/homelab-alpha/dynamis/commit/08ab7695cf745b5b7de965220469005f34ef669f) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(config): correct the state codes of pack 5 [5b213ca](https://github.com/homelab-alpha/dynamis/commit/5b213ca3fbb2f102a5ee2c68704c9310ec9bd2ff) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.7.0] - 2026-12-28

### Added

- feat(card): add the views API and Help [c2e05b5](https://github.com/homelab-alpha/dynamis/commit/c2e05b5d8af147cdec6258e79d68e11f70b609fe) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs(roadmap): plan options for API and Help [f4d95a1](https://github.com/homelab-alpha/dynamis/commit/f4d95a124ea002e3c33b559f596b4641c20ed559) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.6.0] - 2026-12-28

### Added

- feat(card): add an API reference [52a0beb](https://github.com/homelab-alpha/dynamis/commit/52a0beb20020232fb97ad2ecb71a16c55dc5ba7b) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat: compare keys with the docs, add sensors [93ff3a9](https://github.com/homelab-alpha/dynamis/commit/93ff3a9501cf30876e25fe5754605f159b20d2f7) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs(roadmap): plan a new wall display [019b255](https://github.com/homelab-alpha/dynamis/commit/019b2557e2b1444433d0407c0c1d23e6c42b029e) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs: match the documentation with the code [d31ffcc](https://github.com/homelab-alpha/dynamis/commit/d31ffcc4c36953b757c6abda70306f361e21eb78) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(card): improve values in the data view [1d5ca40](https://github.com/homelab-alpha/dynamis/commit/1d5ca401c6c503608591790db877e9567a7275d3) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): add key 1501 to the tested keys [24af6a2](https://github.com/homelab-alpha/dynamis/commit/24af6a2c743daaf1dc5ab0981fdaec09080fbafc) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): name the MOSFET temperature [98eeb86](https://github.com/homelab-alpha/dynamis/commit/98eeb864e132c81b7e00762f331f6af0546484d0) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.5.0] - 2026-12-28

### Added

- feat(card): add traces with day, week, and month [465e1ee](https://github.com/homelab-alpha/dynamis/commit/465e1eeb3e7f7088552e2cc9e9f6e9b00d55f50a) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add solar chart, calendar, and zoom [ad03d35](https://github.com/homelab-alpha/dynamis/commit/ad03d354647f226cc97eebd525327cc11958178b) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add an option for solar per MPPT [5acd337](https://github.com/homelab-alpha/dynamis/commit/5acd3373e743cbe3584994c6144047f8ad6e0fd5) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): draw traces in the style of Kairos [ee4abf3](https://github.com/homelab-alpha/dynamis/commit/ee4abf327495075b6dde7e7f879725711fa75e08) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): zoom every chart on its own [38031c2](https://github.com/homelab-alpha/dynamis/commit/38031c28570be155e316a7769407ebee3b18b180) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): show the traces in lanes [a9a9e4e](https://github.com/homelab-alpha/dynamis/commit/a9a9e4e994e3415ff739df3a2098ef396c703ad9) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): draw the traces as calm lines [e58b469](https://github.com/homelab-alpha/dynamis/commit/e58b469f1458793c4e29a8f830e04d96c10c5dc7) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): let the charts grow with the card [936ecef](https://github.com/homelab-alpha/dynamis/commit/936eceff9e1c44b86db26e1141aa199fe4b99622) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): show the traces in tiles with bars [3274815](https://github.com/homelab-alpha/dynamis/commit/3274815e824ef5981f8e50548c33f49d3b72691a) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): split step of today, show average [98ae774](https://github.com/homelab-alpha/dynamis/commit/98ae774cff2d046ca395600da25418f0b1bd0827) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs(roadmap): add v0.5.1 and finish v0.5.0 [3ece035](https://github.com/homelab-alpha/dynamis/commit/3ece035bbb6591d41169cc2d1bce789b20562711) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(card): keep the scroll position on new data [e8f6222](https://github.com/homelab-alpha/dynamis/commit/e8f6222e0528f9206d6add9c441211df6fd2438b) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): let a click not keep the moment [6a75550](https://github.com/homelab-alpha/dynamis/commit/6a75550fb776f06be18985c7e229da0726976cd0) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): make the traces only charts [7d34175](https://github.com/homelab-alpha/dynamis/commit/7d34175a9f9ffbf7f8c35561cb0441ffcd5c2133) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): limit average line and min/max [02d750a](https://github.com/homelab-alpha/dynamis/commit/02d750abbaaac3684eaab021afb97cc8a1c8bc5b) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): let bars fill their day or hour [0734141](https://github.com/homelab-alpha/dynamis/commit/073414167c07c5d6fa9d2e26228ca3f2a8304ef6) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.4.0] - 2026-12-27

### Added

- feat(card): calm the time that remains [18153dd](https://github.com/homelab-alpha/dynamis/commit/18153ddda2533fa6721939a784be729d138ac278) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add the display modes for a kiosk [b0e1894](https://github.com/homelab-alpha/dynamis/commit/b0e1894e692f96bee6a423e04331a730233d09fc) by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add own limits for orange values [b2c8845](https://github.com/homelab-alpha/dynamis/commit/b2c8845b58a7054d9933d9cb5b37e9f414bfac65) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(card): show times in hours and minutes [5199766](https://github.com/homelab-alpha/dynamis/commit/5199766eca140fbccf8ed6b32892b0a2b88da942) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.3.0] - 2026-12-27

### Added

- feat(card): calculate the values in the card [a68c815](https://github.com/homelab-alpha/dynamis/commit/a68c81528124d767b30f94bbb7c14d2d9edc4bd3) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- refactor(config): remove the template sensors [ab6a7db](https://github.com/homelab-alpha/dynamis/commit/ab6a7db199a6c97151928b927e1c1c0c010803ba) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(config): quote the name of the secret [4c30dfb](https://github.com/homelab-alpha/dynamis/commit/4c30dfb3b352f203b6723876d91e35d2dc38a8d9) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): show the solar total in kWh [70b2a3d](https://github.com/homelab-alpha/dynamis/commit/70b2a3da503563b3debc3d83985c55fb9c496e6d) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): take the state from the power [1fc8866](https://github.com/homelab-alpha/dynamis/commit/1fc8866d5d368a0653bb1031614d4b0bbe152fd3) by [@homelab-alpha](https://github.com/homelab-alpha)

## [0.2.0] - 2026-12-27

### Added

- feat: set up Dynamis with the Indevolt sensors by [@homelab-alpha](https://github.com/homelab-alpha)
- feat(card): add the dashboard card [a7069b5](https://github.com/homelab-alpha/dynamis/commit/a7069b50726db0716cae45fe841ef7cad26cbde1) by [@homelab-alpha](https://github.com/homelab-alpha)

### Changed

- docs: add the contribution notice [0e8b2ac](https://github.com/homelab-alpha/dynamis/commit/0e8b2ace44a9ea50803217faaf55e2a1cfe91a8b) by [@homelab-alpha](https://github.com/homelab-alpha)
- ci: add the HACS validation [3774eb6](https://github.com/homelab-alpha/dynamis/commit/3774eb6734814adc4c25ec141f365c79af9af8a4) by [@homelab-alpha](https://github.com/homelab-alpha)
- docs(readme): add the Marketplace installation [4595baf](https://github.com/homelab-alpha/dynamis/commit/4595baf7a51b5eae28e2d449aedbc6716e1dc5ef) by [@homelab-alpha](https://github.com/homelab-alpha)

### Fixed

- fix(card): correct values of a real battery [aa0532a](https://github.com/homelab-alpha/dynamis/commit/aa0532aeb28943aa6b7acdcdadc7a0c8d794fa13) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): show energy with two decimals [1ff7bcf](https://github.com/homelab-alpha/dynamis/commit/1ff7bcffc38094c59f62289f7a371336ddb71340) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): correct values while discharging [28f70c2](https://github.com/homelab-alpha/dynamis/commit/28f70c21b6318dd99251ac68da6f33f93a8ddabf) by [@homelab-alpha](https://github.com/homelab-alpha)
- fix(card): hide a power factor of zero [5c24ec4](https://github.com/homelab-alpha/dynamis/commit/5c24ec40beb96655f02acd2b27ce2d5318d0836d) by [@homelab-alpha](https://github.com/homelab-alpha)
