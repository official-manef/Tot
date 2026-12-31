# TOT mobile release checklist

Starter baseline: rahmanef63/template-svelte-rust-starter at cfebd3b, rust profile. Keep the product's local Rust/WASM engine independent from the Axum health proxy and Convex account sync. No service keys are needed for guest mode. Account data, AI requests and health probes must stay out of the offline cache.

## Test on real devices
- iPhone Safari and Home Screen, Android Chrome tab and standalone. Test with a guest profile first. Back up local tasks before changing launch context. Do not assume that tabs and installed apps share the same local data.
- Open More. Check Safari Share guidance on iPhone and Chrome guidance on Android. Use a fresh eligible Chrome profile to test accept, dismiss, and reopen. Installed mode should hide the install CTA.
- Wait for offline readiness. Close, enable airplane mode and launch via icon. Add tasks, rank, reload and verify results. Reconnect, repair missing files, and verify that clearing old cache preserves tasks.
- Start with 15 long tasks. Drag up and down over cards, the note field and the drawer backdrop. Confirm the header, bottom controls and underlying list stay fixed during modal scrolling. Repeat with keyboard open and after rotation.
- Open two tabs during a release. Keep a draft or timer active. Check that no forced reload occurs. Check the sync indicator during a pending save, then retry after network failure. Only apply the update after changes are saved.
- Open Device and services. Check the local engine, optional API with and without RUST_API_URL, and guest vs signed-in status. Decline persistent storage and confirm local use still works. Treat downloaded JSON as private. To restore, paste JSON in Settings only after exporting the current state.
- Privacy on a shared browser profile: local-first task data (guest and each signed-in account) is stored as plaintext in this browser, not encrypted. Signing out does not delete the account copy unless the user opts in, and only after sync is finished. Anyone using the same browser profile can read leftover guest or account data. The session cookie is encrypted; server BYOK keys use AES-256-GCM. Local backups and exported JSON are not encrypted.
- Enable timer notifications only via a user action. Test allowed and denied states. Local timers cannot guarantee delivery while suspended or closed.

## References
- https://support.apple.com/guide/iphone/turn-a-website-into-an-app-iph42ab2f3a7/ios
- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- https://web.dev/learn/pwa/installation-prompt
- https://web.dev/articles/service-worker-lifecycle
- https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist
