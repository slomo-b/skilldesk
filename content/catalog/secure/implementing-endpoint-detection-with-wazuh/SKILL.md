---
name: Implementing Endpoint Detection with Wazuh
slug: implementing-endpoint-detection-with-wazuh
category: Secure & Comply
domain: Security & Compliance
summary: Deploys and configures Wazuh SIEM/XDR for endpoint detection, covering agent authentication and management, custom decoder and rule XML creation, alert querying via the Wazuh REST API, rule testing with wazuh-logtest, and automated active-response actions. Use when setting up endpoint detection and response, writing or testing custom Wazuh rules, or querying and triaging Wazuh alerts.
description: Deploys and configures Wazuh SIEM/XDR for endpoint detection, covering agent authentication and management, custom decoder and rule XML creation, alert querying via the Wazuh REST API, rule testing with wazuh-logtest, and automated active-response actions. Use when setting up endpoint detection and response, writing or testing custom Wazuh rules, or querying and triaging Wazuh alerts.
whenToUse: setting up endpoint detection and response, writing or testing custom Wazuh rules, or querying and triaging Wazuh alerts. Deploys and configures Wazuh SIEM/XDR for endpoint detection, covering agent authentication and management, custom decoder and rule XML creation, alert querying via the Wazuh REST API, rule testing with wazuh-…
whenNotToUse: ""
tags:
  - siem
  - xdr
  - wazuh
  - endpoint-detection
  - custom-rules
  - incident-response
  - python
  - detection
tools:
  - Python
triggers:
  - setting up endpoint detection and response, writing or testing custom Wazuh rules, or querying and triaging Wazuh alerts.
  - Deploys and configures Wazuh SIEM/XDR for endpoint detection, covering agent authentication and management, custom decoder and rule XML creation, alert querying via the Wazuh REST API, rule testing with wazuh-…
  - Help with Implementing Endpoint Detection With Wazuh
  - Implementing Endpoint Detection With Wazuh for my project
  - Implementing Endpoint Detection With Wazuh guidance for Secure & Comply
  - Implementing Endpoint Detection With Wazuh workflow
examples:
  - task: "Help me with Implementing Endpoint Detection With Wazuh: Deploys and configures Wazuh SIEM/XDR for endpoint detection, covering agent authentication and management, custom decoder and rule XML creation, alert querying via the Wazuh REST…"
    context: "Task type: Secure & Comply · Domain: Security & Compliance"
  - task: I need a practical plan for Implementing Endpoint Detection With Wazuh.
    context: setting up endpoint detection and response, writing or testing custom Wazuh rules, or querying and triaging Wazuh alerts.
  - task: Apply Implementing Endpoint Detection With Wazuh to my current project and guide me step by step.
    context: "Domain: Security & Compliance"
riskLevel: medium
version: "1.0"
author: mukul975 (community collection, not affiliated with Anthropic)
license: Apache-2.0
sourceUrl: https://github.com/mukul975/Anthropic-Cybersecurity-Skills/blob/87435c9b130524649ac81fbc06a886d074600ba5/skills/implementing-endpoint-detection-with-wazuh/SKILL.md
sourceRepo: mukul975/Anthropic-Cybersecurity-Skills
sourcePath: skills/implementing-endpoint-detection-with-wazuh/SKILL.md
sourceCommit: 87435c9b130524649ac81fbc06a886d074600ba5
source: github
extra:
  github:
    repo: mukul975/Anthropic-Cybersecurity-Skills
    path: skills/implementing-endpoint-detection-with-wazuh/SKILL.md
    commit: 87435c9b130524649ac81fbc06a886d074600ba5
    stars: 37780
    originalName: implementing-endpoint-detection-with-wazuh
    sourceKey: cybersecurity
  taskTypeSlug: secure
  domainSlug: security-compliance
  originalFrontmatter:
    license: Apache-2.0
    domain: cybersecurity
    subdomain: security-operations
---

# Implementing Endpoint Detection with Wazuh

## Overview

Wazuh is an open-source SIEM and XDR platform for endpoint monitoring, threat detection, and compliance. This skill covers managing agents via the Wazuh REST API, creating custom decoders and rules in XML for organization-specific detections, querying alerts, and testing rule logic using the logtest endpoint.


## When to Use

- When deploying or configuring implementing endpoint detection with wazuh capabilities in your environment
- When establishing security controls aligned to compliance requirements
- When building or improving security architecture for this domain
- When conducting security assessments that require this implementation

## Prerequisites

- Wazuh Manager 4.x deployed with API enabled
- Python 3.9+ with `requests` library
- API credentials (username/password for JWT authentication)
- Understanding of Wazuh decoder and rule XML syntax

## Steps

### Step 1: Authenticate to Wazuh API
Obtain JWT token via POST to /security/user/authenticate.

### Step 2: List and Monitor Agents
Query agent status, versions, and last keep-alive via /agents endpoint.

### Step 3: Query Security Alerts
Search alerts by rule ID, severity, agent, or time range.

### Step 4: Test Custom Rules with Logtest
Use the /logtest endpoint to validate decoder and rule logic against sample log lines.

## Expected Output

JSON report with agent inventory, alert statistics, rule coverage, and logtest validation results.
