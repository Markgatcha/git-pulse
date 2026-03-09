# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-03-09

### Added

- Initial `git-pulse` CLI with `pulse`, `digest`, `watch`, `config`, and `auth` commands.
- GitHub REST + GraphQL client with pagination, retry behavior, workflow failure tracking, and repo-event aggregation.
- Ink dashboard with repository cards, PR queue, activity feed, and burnout meter.
- OpenAI-powered digest generation with deterministic fallback summaries.
- Cross-platform configuration storage in `~/.git-pulse/config.json`.
- Jest + msw test suite covering GitHub aggregation, digest formatting, and utility behavior.
- GitHub Actions CI matrix and semantic-release automation scaffolding.

### Changed

- N/A for the initial release.

### Fixed

- N/A for the initial release.
