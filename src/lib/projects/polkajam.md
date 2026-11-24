---
title: 'PolkaJAM'
excerpt: "Parity's JAM full node implementation, performant ready for the JAM network launch."
start: '2026-08'
updated: '2026-11-09'
progressSection: 'PolkaJAM'
progressBy: 'items'
---

## Abstract

The deliverable is **PolkaJAM**, Parity's full node implementation of JAM. It will implement the Gray
Paper (GP 1.0) and the JAM networking protocol, and needs to be robust and fast enough to be the only
implementation running at the initial network launch. The target network is to have ~200 validators
running ~60–70 cores with a 6-second slot time. In favourable conditions it will accumulate one
work-package per core every slot, with finality lagging by no more than 2 blocks, and it will serve
5,000 simultaneously connected light nodes. Nodes must not crash, must keep memory and disk usage
bounded, must degrade gracefully under load or DoS, and must be safe to restart at once. Alongside
the node come an **in-browser light node** library and the **testing infrastructure** needed to
prove all this: stress and byzantine testnets on the Toaster, TART telemetry, and per-subsystem
randomised and performance test suites. Delivery ends with a public testnet run by non-Parity
validators and the real network launch.

## Phases & Milestones

### Gray Paper

- [x] **2026-09**: External 0.8 GP audit complete. <!-- #audited-gp-0-8 -->
- [ ] **2026-11**: GP 0.8.1 release. This includes the last major changes outside of the PVM; 0.8.1 to 1.0 should only include minor changes, with the exception of changes to complete the PVM gas model. <!-- #spec-gp-0-8-1 -->
- [ ] **2026-12**: GP 0.9 release. This will include the final changes to the PVM gas model and minor changes to address audit findings. <!-- #weights-gp-0-9 -->
- [ ] **2026-12**: External 1.0 GP audit begins.
- [ ] **2027-01**: External 1.0 GP audit complete. <!-- #audited-gp-1-0 -->
- [ ] **2027-01**: GP "1.0" release. No big changes from 0.8.1 and 0.9; most changes should be fixes, in particular in response to the external audit. Assumed not to contain the networking spec, so it may not actually be called 1.0.

### Toaster, TART & stress testing

- [x] **2026-08**: Hardware stress-tested with standard tools (i.e. not PolkaJAM). Stable machines and utilisation level identified.
- [x] **2026-09**: Dedicated testnet for JAM stress testing, with parameters matching planned launch params. Restarted daily with the latest version of PolkaJAM, except on weekends where it is left running for at least 2 full days.
  - [ ] Block time to be changed to 2s when PolkaJAM is ready.
- [x] **2026-09**: Stress test automatically run against the stress testnet.
- [x] **2026-09**: TART running on the stress testnet, with a basic Grafana frontend, improved over time based on requests from the JAM team. Not a deliverable; it exists only to support development.
- [ ] **2026-09**: Stress test metrics tracked over time and visible on a dashboard.
- [ ] **2026-10**: Validator set changes every epoch on the stress testnet.
- [ ] **2026-11**: Machine with 9175F for PVM performance testing.
- [ ] **2026-11**: Dedicated testnet for Parachain Service development, with cut-down parameters, restarted weekly with the latest version of PolkaJAM.
- [ ] **2026-11**: TART instance running against the parachain testnet.
- [ ] **2026-12**: Daily JAM stress test alternates between the regular stress test and a byzantine stress test, with metrics tracked and displayed separately on the dashboard. The byzantine test should ultimately cover network disruption and useful validator misbehaviours, extended over time.
- [ ] **2027-01**: Light nodes introduced to the stress tests. Light nodes track finality and make small state requests.

### PolkaJAM

- [x] **2025-05**: Nightly releases available at <https://github.com/paritytech/polkajam-releases>, currently implementing GP 0.6.5.
- [x] **2025-06**: GP 0.6.6 implemented.
- [x] **2025-07**: GP 0.6.7 implemented
- [x] **2025-08**: GP 0.7.0 implemented.
- [x] **2025-10**: GP 0.7.1 implemented. GP 0.7.1 in particular combined the Accumulate and On-transfer PVM entry points and added the Registrar service privilege.
- [x] **2025-11**: GP 0.7.2 implemented. GP 0.7.2 included a variety of minor fixes.
- [x] **2025-12**: Proxy node support. Proxy nodes forward work-package submissions and DA requests to the active validators.
- [x] **2026-02**: Auditing subsystem broadly implemented and working.
- [x] **2026-05**: Disputes extrinsic construction implemented.
- [x] **2026-07**: WebTransport support implemented.
- [x] **2026-09**: Warp sync working.
- [x] **2026-10**: GP 0.8.0 implemented. GP 0.8.0 in particular included a new PVM gas model and support for changing the validator set size between epochs. <!-- #conformance-gp-0-8 -->
- [ ] **2026-11**: PolkaJAM implements GP 0.8.1 and is functionally complete except for BEEFY. It is not expected to meet the reliability or performance requirements at this point. <!-- #conformance-gp-0-8-1 -->
- [ ] **2026-11**: BEEFY implemented.
- [ ] **2026-11**: Performance tests exist for the major subsystems: guaranteeing, availability, auditing, finality, block execution. <!-- #perftest-subsystems -->
- [ ] **2026-12**: 100% capacity stress test runs for 2 days on the Toaster with PolkaJAM validators and chain parameters set as they will be for launch: no node failures, 99% work-package throughput, max 2 blocks finality lag. The planned launch parameters may need adjusting to make this possible. <!-- #performance-full-capacity -->
- [ ] **2027-01**: PolkaJAM implements GP 1.0.0 <!-- #conformance-gp-1-0 -->
- [ ] **2027-02**: PolkaJAM implements GP 1.0.1 <!-- #conformance-gp-1-0-1 -->
- [ ] **2027-02**: 100% capacity stress test runs as above, with the addition of ~5000 light nodes.
- [ ] **2027-02**: Byzantine stress test stable over 2 days. <!-- #reliability-byzantine -->
- [ ] **TBD**: External PolkaJAM audit.

### Launch

- [ ] **2027-02**: Public test network with non-Parity validator nodes, running for at least a month prior to the real network launch. <!-- #launch-public-testnet -->
- [ ] **2027-03**: Real test network launch.
