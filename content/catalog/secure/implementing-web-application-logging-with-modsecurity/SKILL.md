---
name: Implementing Web Application Logging with ModSecurity
slug: implementing-web-application-logging-with-modsecurity
category: Secure & Comply
domain: Security & Compliance
summary: Configure ModSecurity WAF with the OWASP Core Rule Set (CRS) for web application audit logging, tuning SecRuleEngine, SecAuditEngine, and CRS paranoia levels to reduce false positives, and writing custom SecRules for application-specific threats. Use when deploying or tuning a ModSecurity WAF, analyzing audit logs for attack detection, or reducing CRS false positives.
description: Configure ModSecurity WAF with the OWASP Core Rule Set (CRS) for web application audit logging, tuning SecRuleEngine, SecAuditEngine, and CRS paranoia levels to reduce false positives, and writing custom SecRules for application-specific threats. Use when deploying or tuning a ModSecurity WAF, analyzing audit logs for attack detection, or reducing CRS false positives.
whenToUse: deploying or tuning a ModSecurity WAF, analyzing audit logs for attack detection, or reducing CRS false positives. Configure ModSecurity WAF with the OWASP Core Rule Set (CRS) for web application audit logging, tuning SecRuleEngine, SecAuditEngine, and CRS paranoia levels to reduce false positives, and writing custom SecRu…
whenNotToUse: ""
tags:
  - modsecurity
  - waf
  - crs
  - owasp
  - web-security
  - audit-logging
  - rule-tuning
  - nginx
tools:
  - Nginx
  - SQL
triggers:
  - deploying or tuning a ModSecurity WAF, analyzing audit logs for attack detection, or reducing CRS false positives.
  - Configure ModSecurity WAF with the OWASP Core Rule Set (CRS) for web application audit logging, tuning SecRuleEngine, SecAuditEngine, and CRS paranoia levels to reduce false positives, and writing custom SecRu…
  - Help with Implementing Web Application Logging With Modsecurity
  - Implementing Web Application Logging With Modsecurity for my project
  - Implementing Web Application Logging With Modsecurity guidance for Secure & Comply
  - Implementing Web Application Logging With Modsecurity workflow
examples:
  - task: "Help me with Implementing Web Application Logging With Modsecurity: Configure ModSecurity WAF with the OWASP Core Rule Set (CRS) for web application audit logging, tuning SecRuleEngine, SecAuditEngine, and CRS paranoia levels to reduce false posit…"
    context: "Task type: Secure & Comply · Domain: Security & Compliance"
  - task: I need a practical plan for Implementing Web Application Logging With Modsecurity.
    context: deploying or tuning a ModSecurity WAF, analyzing audit logs for attack detection, or reducing CRS false positives.
  - task: Apply Implementing Web Application Logging With Modsecurity to my current project and guide me step by step.
    context: "Domain: Security & Compliance"
riskLevel: medium
version: "1.0"
author: mukul975 (community collection, not affiliated with Anthropic)
license: Apache-2.0
sourceUrl: https://github.com/mukul975/Anthropic-Cybersecurity-Skills/blob/87435c9b130524649ac81fbc06a886d074600ba5/skills/implementing-web-application-logging-with-modsecurity/SKILL.md
sourceRepo: mukul975/Anthropic-Cybersecurity-Skills
sourcePath: skills/implementing-web-application-logging-with-modsecurity/SKILL.md
sourceCommit: 87435c9b130524649ac81fbc06a886d074600ba5
source: github
extra:
  github:
    repo: mukul975/Anthropic-Cybersecurity-Skills
    path: skills/implementing-web-application-logging-with-modsecurity/SKILL.md
    commit: 87435c9b130524649ac81fbc06a886d074600ba5
    stars: 37780
    originalName: implementing-web-application-logging-with-modsecurity
    sourceKey: cybersecurity
  taskTypeSlug: secure
  domainSlug: security-compliance
  originalFrontmatter:
    license: Apache-2.0
    domain: cybersecurity
    subdomain: web-application-security
---

# Implementing Web Application Logging with ModSecurity

## Overview

ModSecurity is an open-source WAF engine that works with Apache, Nginx, and IIS. The OWASP
Core Rule Set (CRS) provides generic attack detection rules covering SQL injection, XSS,
RCE, LFI, and other OWASP Top 10 attacks. ModSecurity logs full request/response data in
audit logs for forensic analysis and generates alerts that feed into SIEM platforms.


## When to Use

- When deploying or configuring implementing web application logging with modsecurity capabilities in your environment
- When establishing security controls aligned to compliance requirements
- When building or improving security architecture for this domain
- When conducting security assessments that require this implementation

## Prerequisites

- Web server (Apache 2.4+ or Nginx) with ModSecurity v3 module
- OWASP CRS v4.x installed
- Log aggregation infrastructure (ELK, Splunk, or Wazuh)

## Steps

1. Install ModSecurity and configure SecRuleEngine in DetectionOnly mode
2. Deploy OWASP CRS v4 and set paranoia level (PL1-PL4)
3. Configure SecAuditEngine for relevant-only logging
4. Tune false positives with SecRuleRemoveById and rule exclusions
5. Switch to blocking mode (SecRuleEngine On) after tuning period
6. Forward audit logs to SIEM for correlation and alerting

## Expected Output

```
ModSecurity: Warning. Pattern match "(?:union\s+select)" [file "/etc/modsecurity/crs/rules/REQUEST-942-APPLICATION-ATTACK-SQLI.conf"] [line "45"] [id "942100"] [msg "SQL Injection Attack Detected via libinjection"] [severity "CRITICAL"]
```
