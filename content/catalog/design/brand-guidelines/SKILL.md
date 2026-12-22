---
name: Anthropic Brand Styling
slug: brand-guidelines
category: Design & UX
domain: Design & UX
summary: Applies Anthropic's official brand colors and typography to any sort of artifact that may benefit from having Anthropic's look-and-feel. Use it when brand colors or style guidelines, visual formatting, or company design standards apply.
description: Applies Anthropic's official brand colors and typography to any sort of artifact that may benefit from having Anthropic's look-and-feel. Use it when brand colors or style guidelines, visual formatting, or company design standards apply.
whenToUse: Applies Anthropic's official brand colors and typography to any sort of artifact that may benefit from having Anthropic's look-and-feel. Use it when brand colors or style guidelines, visual formatting, or company design standards apply.
whenNotToUse: ""
tags:
  - python
  - brand
  - anthropic
  - colors
  - guidelines
  - applies
  - apply
tools:
  - Python
triggers:
  - Applies Anthropic's official brand colors and typography to any sort of artifact that may benefit from having Anthropic's look-and-feel.
  - Use it when brand colors or style guidelines, visual formatting, or company design standards apply.
  - Help with Brand Guidelines
  - Brand Guidelines for my project
  - Brand Guidelines guidance for Design & UX
  - Brand Guidelines workflow
examples:
  - task: "Help me with Brand Guidelines: Applies Anthropic's official brand colors and typography to any sort of artifact that may benefit from having Anthropic's look-and-feel. Use it when brand colors or style guidelin…"
    context: "Task type: Design & UX · Domain: Design & UX"
  - task: I need a practical plan for Brand Guidelines.
    context: Applies Anthropic's official brand colors and typography to any sort of artifact that may benefit from having Anthropic's look-and-feel.
  - task: Apply Brand Guidelines to my current project and guide me step by step.
    context: "Domain: Design & UX"
riskLevel: low
version: 1.0.0
author: Anthropic
license: Apache-2.0
sourceUrl: https://github.com/anthropics/skills/blob/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/brand-guidelines/SKILL.md
sourceRepo: anthropics/skills
sourcePath: skills/brand-guidelines/SKILL.md
sourceCommit: c82f95bc9d46711013adb11f692bcd915f559ce0
source: github
extra:
  github:
    repo: anthropics/skills
    path: skills/brand-guidelines/SKILL.md
    commit: c82f95bc9d46711013adb11f692bcd915f559ce0
    stars: 209793
    originalName: brand-guidelines
    sourceKey: anthropics
  taskTypeSlug: design
  domainSlug: design-ux
  originalFrontmatter:
    license: Complete terms in LICENSE.txt
---

# Anthropic Brand Styling

## Overview

To access Anthropic's official brand identity and style resources, use this skill.

**Keywords**: branding, corporate identity, visual identity, post-processing, styling, brand colors, typography, Anthropic brand, visual formatting, visual design

## Brand Guidelines

### Colors

**Main Colors:**

- Dark: `#141413` - Primary text and dark backgrounds
- Light: `#faf9f5` - Light backgrounds and text on dark
- Mid Gray: `#b0aea5` - Secondary elements
- Light Gray: `#e8e6dc` - Subtle backgrounds

**Accent Colors:**

- Orange: `#d97757` - Primary accent
- Blue: `#6a9bcc` - Secondary accent
- Green: `#788c5d` - Tertiary accent

### Typography

- **Headings**: Poppins (with Arial fallback)
- **Body Text**: Lora (with Georgia fallback)
- **Note**: Fonts should be pre-installed in your environment for best results

## Features

### Smart Font Application

- Applies Poppins font to headings (24pt and larger)
- Applies Lora font to body text
- Automatically falls back to Arial/Georgia if custom fonts unavailable
- Preserves readability across all systems

### Text Styling

- Headings (24pt+): Poppins font
- Body text: Lora font
- Smart color selection based on background
- Preserves text hierarchy and formatting

### Shape and Accent Colors

- Non-text shapes use accent colors
- Cycles through orange, blue, and green accents
- Maintains visual interest while staying on-brand

## Technical Details

### Font Management

- Uses system-installed Poppins and Lora fonts when available
- Provides automatic fallback to Arial (headings) and Georgia (body)
- No font installation required - works with existing system fonts
- For best results, pre-install Poppins and Lora fonts in your environment

### Color Application

- Uses RGB color values for precise brand matching
- Applied via python-pptx's RGBColor class
- Maintains color fidelity across different systems
