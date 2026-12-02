# Fjalë project instructions

- Preserve the mobile-first Fjalë identity, keyboard access, both themes, and five primary learning destinations.
- Keep curriculum data in `src/content`, runtime schemas in `src/domain`, persistence in `src/data`, and presentation in `src/ui`. UI code accesses user data through the repository interface.
- Preserve stable content IDs and add a migration when changing the IndexedDB structure. Verify upgrades with older data.
- Follow [CONTENT_RULES.md](CONTENT_RULES.md) and label unreviewed content as draft.
- Keep the app local-first and free of paid service dependencies. Cloud sync and the conversation tutor require separate product decisions.
- Preserve relative asset URLs, hash routing, and the production offline shell. Run the checks in [TESTING.md](TESTING.md) before handing off changes and report any unverified behavior.
