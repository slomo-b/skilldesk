# Incident Response Playbook

## Roles

- Incident Commander: coordinates response, owns decisions and communication cadence.
- Operations Lead: executes containment, mitigation and recovery steps.
- Communications Lead: updates stakeholders and customers.
- Scribe: records the timeline and evidence for the post-incident review.

## Detection and Triage

- [ ] Confirm the alert and classify severity (SEV1-SEV3).
- [ ] Open an incident channel and assign the Incident Commander.
- [ ] Record the initial timeline and affected systems.

## Containment

- [ ] Isolate affected hosts or rotate compromised credentials.
- [ ] Block abusive traffic at the edge or API gateway.
- [ ] Preserve logs and forensic evidence before remediation.

## Communication

- Update the incident channel at a fixed cadence (every 15-30 minutes for SEV1).
- Notify customers within the agreed SLA and publish status updates.
- Escalate to legal or privacy teams when personal data may be affected.

## Recovery and Verification

- Deploy the fix through the normal CI/CD path.
- Verify health checks, error rates and data integrity.

## Post-Incident Review

- Hold a blameless retrospective within five business days.
- Document root cause, timeline, impact and follow-up actions with owners.
