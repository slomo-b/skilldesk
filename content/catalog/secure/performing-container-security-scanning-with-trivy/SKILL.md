---
name: Performing Container Security Scanning With Trivy
slug: performing-container-security-scanning-with-trivy
category: Secure & Comply
domain: Security & Compliance
summary: "Runs Trivy across every target type it supports - container images, filesystems, Git repositories, and Kubernetes clusters - for OS and dependency vulnerabilities, IaC misconfiguration, exposed secrets, and licences, generating CycloneDX or SPDX SBOMs. Use when integrating Trivy into CI/CD, deploying the Trivy Kubernetes operator, scanning non-image targets, or triaging results at scale. Keywords: Trivy, trivy k8s, operator, SBOM, CycloneDX, SPDX, misconfig, secret scanning. Do not use for a si…"
description: "Runs Trivy across every target type it supports - container images, filesystems, Git repositories, and Kubernetes clusters - for OS and dependency vulnerabilities, IaC misconfiguration, exposed secrets, and licences, generating CycloneDX or SPDX SBOMs. Use when integrating Trivy into CI/CD, deploying the Trivy Kubernetes operator, scanning non-image targets, or triaging results at scale. Keywords: Trivy, trivy k8s, operator, SBOM, CycloneDX, SPDX, misconfig, secret scanning. Do not use for a single Docker image scan - use scanning-docker-images-with-trivy."
whenToUse: "integrating Trivy into CI/CD, deploying the Trivy Kubernetes operator, scanning non-image targets, or triaging results at scale. Runs Trivy across every target type it supports - container images, filesystems, Git repositories, and Kubernetes clusters - for OS and dependency vulnerabilities, IaC misconfiguration, exposed secrets, and li… Keywords: Trivy, trivy k8s, operator, SBOM, CycloneDX, SPDX, misconfig, secret scanning."
whenNotToUse: ""
tags:
  - trivy
  - container-security
  - vulnerability-scanning
  - sbom
  - docker
  - kubernetes
  - devsecops
  - supply-chain
tools:
  - Docker
  - Kubernetes
  - Terraform
  - GitHub Actions
triggers:
  - integrating Trivy into CI/CD, deploying the Trivy Kubernetes operator, scanning non-image targets, or triaging results at scale.
  - Runs Trivy across every target type it supports - container images, filesystems, Git repositories, and Kubernetes clusters - for OS and dependency vulnerabilities, IaC misconfiguration, exposed secrets, and li…
  - "Keywords: Trivy, trivy k8s, operator, SBOM, CycloneDX, SPDX, misconfig, secret scanning."
  - Help with Performing Container Security Scanning With Trivy
  - Performing Container Security Scanning With Trivy for my project
  - Performing Container Security Scanning With Trivy guidance for Secure & Comply
examples:
  - task: "Help me with Performing Container Security Scanning With Trivy: Runs Trivy across every target type it supports - container images, filesystems, Git repositories, and Kubernetes clusters - for OS and dependency vulnerabilities, IaC misconfigur…"
    context: "Task type: Secure & Comply · Domain: Security & Compliance"
  - task: I need a practical plan for Performing Container Security Scanning With Trivy.
    context: integrating Trivy into CI/CD, deploying the Trivy Kubernetes operator, scanning non-image targets, or triaging results at scale.
  - task: Apply Performing Container Security Scanning With Trivy to my current project and guide me step by step.
    context: "Domain: Security & Compliance"
riskLevel: medium
version: "1.0"
author: mukul975 (community collection, not affiliated with Anthropic)
license: Apache-2.0
sourceUrl: https://github.com/mukul975/Anthropic-Cybersecurity-Skills/blob/87435c9b130524649ac81fbc06a886d074600ba5/skills/performing-container-security-scanning-with-trivy/SKILL.md
sourceRepo: mukul975/Anthropic-Cybersecurity-Skills
sourcePath: skills/performing-container-security-scanning-with-trivy/SKILL.md
sourceCommit: 87435c9b130524649ac81fbc06a886d074600ba5
source: github
extra:
  github:
    repo: mukul975/Anthropic-Cybersecurity-Skills
    path: skills/performing-container-security-scanning-with-trivy/SKILL.md
    commit: 87435c9b130524649ac81fbc06a886d074600ba5
    stars: 37780
    originalName: performing-container-security-scanning-with-trivy
    sourceKey: cybersecurity
  taskTypeSlug: secure
  domainSlug: security-compliance
  originalFrontmatter:
    license: Apache-2.0
    domain: cybersecurity
    subdomain: container-security
---

# Performing Container Security Scanning with Trivy

## Overview

Trivy is an open-source security scanner by Aqua Security that detects vulnerabilities in OS packages and language-specific dependencies, infrastructure-as-code misconfigurations, exposed secrets, and software license issues across container images, filesystems, Git repositories, and Kubernetes clusters. Trivy generates Software Bill of Materials (SBOM) in CycloneDX and SPDX formats for supply chain transparency. This skill covers comprehensive container image scanning, CI/CD pipeline integration, Kubernetes operator deployment, and scan result triage for security operations.


## When to Use

- When conducting security assessments that involve performing container security scanning with trivy
- When following incident response procedures for related security events
- When performing scheduled security testing or auditing activities
- When validating security controls through hands-on testing

## Prerequisites

- Trivy v0.50+ installed (binary, Docker, or Homebrew)
- Docker daemon access for local image scanning
- Container registry credentials for remote image scanning
- CI/CD platform (GitHub Actions, GitLab CI, Jenkins) for pipeline integration
- Kubernetes cluster for Trivy Operator deployment (optional)

## Steps

### Step 1: Scan Container Images

Run vulnerability and secret scanning against container images from local builds or remote registries. Configure severity thresholds and ignore unfixed vulnerabilities.

### Step 2: Generate SBOM

Produce CycloneDX or SPDX SBOM documents from scanned images for supply chain compliance and vulnerability tracking across the software lifecycle.

### Step 3: Scan IaC and Kubernetes Manifests

Detect misconfigurations in Dockerfiles, Kubernetes YAML, Terraform, and Helm charts using built-in policy checks aligned with CIS benchmarks.

### Step 4: Integrate into CI/CD

Add Trivy scanning as a pipeline gate that blocks builds with critical/high vulnerabilities, generates SARIF reports for GitHub Advanced Security, and produces JUnit XML for test dashboards.

## Expected Output

JSON/table report listing CVEs with severity, CVSS scores, fixed versions, affected packages, misconfiguration findings, and exposed secrets with file locations.
