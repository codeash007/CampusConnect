
## Profile UI completion

The authenticated My profile screen now reads `account.snapshot` instead of showing a hardcoded personal profile. New accounts get default preference and age-check rows initialized safely on their first snapshot request. Users see a clear create-profile onboarding state when no profile exists, and can create or edit display name, bio, course, and year through a validated modal backed by `account.saveProfile`; successful saves invalidate the account snapshot. The labelled demo keeps its synthetic profile controls separate from authenticated data.

The profile editor is implemented and typechecked. Live authenticated save verification still requires an authorized OAuth test account; the public demo remains intentionally synthetic.
