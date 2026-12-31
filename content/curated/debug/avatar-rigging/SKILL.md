---
name: Fixing Character Rigging & Avatars
slug: avatar-rigging
category: Debug & Fix
domain: Game Development
summary: "Fixes broken 3D characters and avatars: limbs that spike or collapse at joints, a mesh stuck in bind pose, a character that T-poses in game, bones pivoting around the wrong origin, and retargeted Mixamo or humanoid clips that twist the model. Covers skin weights, rest pose and bone roll, glTF joint limits, Unity Humanoid and Godot RetargetModifier3D mapping, and three.js SkeletonUtils. Not for animator state machines or ragdoll physics."
description: "Fixes broken 3D characters and avatars: limbs that spike or collapse at joints, a mesh stuck in bind pose, a character that T-poses in game, bones pivoting around the wrong origin, and retargeted Mixamo or humanoid clips that twist the model. Covers skin weights, rest pose and bone roll, glTF joint limits, Unity Humanoid and Godot RetargetModifier3D mapping, and three.js SkeletonUtils. Not for animator state machines or ragdoll physics."
whenToUse: "A rigged character deforms wrong, stays in bind pose, T-poses in game, spikes at a joint, rotates around the wrong pivot, or breaks only after export or retargeting. Avatar import warnings, Mixamo clips that twist the model, or a mesh that vanishes when animated."
whenNotToUse: "Wiring animation states, parameters and blend trees (`unity-animation`, `godot-animation`), ragdolls and joint physics (`unity-physics`), creating or sourcing the art (`create-game-assets`), or runtime skinning performance budgets (`performance-optimization`)."
tags:
  - rigging
  - skinning
  - avatar
  - retargeting
  - weights
  - skeleton
  - gltf
  - fbx
  - mixamo
  - blender
  - unity
  - godot
  - three-js
  - unreal-engine
tools:
  - Blender
  - Unity
  - Godot
  - Three.js
  - Unreal Engine
  - Mixamo
triggers:
  - a rigged model spikes, collapses or twists at a joint when it animates
  - the character T-poses or stays in bind pose in game
  - a retargeted Mixamo or humanoid animation turns the model inside out
  - Unity warns that the avatar bone mapping is invalid or the model is not in T-pose
  - bones rotate around the wrong pivot or the mesh is offset from the skeleton after import
  - the skinned mesh is invisible, half missing or black only when animated
  - the character floats, slides or foot-skates after retargeting
  - rigging looks fine in Blender but breaks after glTF or FBX export
examples:
  - task: "The arms spike and collapse at the shoulders in Unity after importing this rigged FBX. Why does the skinning look broken only when the character moves?"
    context: "FBX from Blender, humanoid rig, ~20 bones per hand"
  - task: "Our Mixamo walk animation twists the character 90 degrees and the feet slide. The model was rigged in Blender with a different rest pose."
    context: "glTF character in three.js r187, SkeletonUtils.retargetClip"
  - task: "The character stays in T-pose in Godot and the Animator warns about a missing avatar mapping. How do I verify the skeleton and weights before touching the animation?"
    context: "Godot 4.3, Skeleton3D, imported GLB"
riskLevel: low
version: 1.0.0
author: SkillDesk
license: CC-BY-4.0
source: curated
---

# Fixing character rigging and avatars

A character is four layers that must agree: the **mesh**, the **skeleton** (bone hierarchy plus
rest pose), the **skin** (which bones move which vertices and how strongly), and the **animation**
(poses plus retarget mapping). Most "rigging bugs" are one layer disagreeing with another — not a
broken tool. Identify the layer before editing anything.

## When to use

- A joint spikes, collapses, twists or tears when the model animates.
- The model T-poses, stays in bind pose, or ignores its skeleton in game.
- Bones pivot around the wrong origin, or the mesh is offset from the skeleton after import.
- A retargeted Mixamo, humanoid or Unreal animation deforms the character oddly.
- The asset looks correct in Blender but breaks after glTF/FBX export, or only in one engine.

**Not this skill:** animator states, parameters, blend trees and layers → `unity-animation` or
`godot-animation`; ragdolls and joint drives → `unity-physics`; the art itself → `create-game-assets`.

## Triage: name the layer first

| Symptom | Most likely layer | First check |
| --- | --- | --- |
| Mesh in T-pose / never moves | Binding or runtime | Armature modifier present, skin applied, animation actually playing? |
| Spikes, candy-wrapper shoulders, collapsed elbows | Skin weights | Influences per vertex > 4, weight sums ≠ 1, stale vertex groups |
| Bone rotates around the wrong point | Rest pose / bone roll | Object scale and rotation applied, bone roll, parent inverse |
| Mesh invisible or half missing only when animated | Skin data | Joint indices out of range, a bone missing from `skin.joints`, bind matrices |
| Twisted limbs after retargeting | Retarget mapping | Source and target rest poses differ; bone map incomplete |
| Character floats, slides, foot-skates | Root motion | Clip baked in place vs root motion, root/hips translation |
| Fine in Blender, broken after export | Exporter | Influence limit, non-uniform scale, apply-modifiers setting |
| Fine in Unity, broken in Godot/three.js | Engine runtime | Avatar mapping, bone lookup after "optimize", max 4 influences |

## Step 1 — reproduce in a neutral viewer

Judge the *asset*, not the engine. Re-import the exported `.glb`/`.fbx` into Blender before
touching engine code, and inspect the file's actual structure:

```bash
npx @gltf-transform/cli inspect character.glb
```

Check that **skins** report the expected joint count, that every **animation** channel targets a bone
that exists in the skin, and that mesh primitives carry `JOINTS_0`/`WEIGHTS_0`. If the exported file
already deforms wrong in a neutral viewer, no engine setting will fix it — go back to the source
rig.

## Step 2 — audit the rig and skin at the source (Blender)

```python
import bpy

obj = bpy.context.object                    # select the skinned mesh first
arm = obj.find_armature()
bones = set(arm.data.bones.keys()) if arm else set()

print("armature:", arm.name if arm else None)
print("armature modifiers:", [m.name for m in obj.modifiers if m.type == "ARMATURE"])
print("shape keys:", [k.name for k in obj.data.shape_keys.key_blocks] if obj.data.shape_keys else [])
print("world scale:", tuple(round(v, 4) for v in obj.matrix_world.to_scale()))

influences = [len([g for g in v.groups if g.weight > 0.0]) for v in obj.data.vertices]
sums = [sum(g.weight for g in v.groups) for v in obj.data.vertices]
print("max influences per vertex:", max(influences))
print("weight sum min/max:", round(min(sums), 4), round(max(sums), 4))
print("vertex groups without a bone:", [vg.name for vg in obj.vertex_groups if vg.name not in bones])
```

Read it like this:

- **`max influences per vertex` > 4** — glTF and most runtimes keep four per vertex (WebGL and
  many mobile skinning paths keep exactly four). Extra influences are silently dropped, which is
  what "it looked fine in Blender" looks like. Fix with Weights → **Limit Total (4)**, then
  **Normalize All** in weight paint mode, and clean weights below ~0.01.
- **Weight sums away from 1.0** — vertices drift, shrink or collapse. **Normalize All** with
  "Lock Active" off.
- **Vertex groups without a bone** — stale weights from a renamed or deleted bone. Delete or
  reassign them; a group with no bone silently does nothing.
- **Non-1 world scale or unapplied rotation** — skinning shears and bones pivot off-axis. Apply
  scale and rotation (`Ctrl+A`) *before* rigging, never after binding.
- **Bone roll** — limbs rotating around their own axis mean a roll/axis mismatch. Recalculate roll
  in edit mode (Armature → Recalculate Roll) and re-check the retarget pose.

Two more Blender checks worth doing once:

1. **Bind pose vs rest pose.** Select the armature in Pose Mode and apply
   **Pose → Apply → Apply Pose as Rest Pose** only when the intended bind pose really is the current
   pose. This changes every animation that was authored against the old rest pose — do it
   deliberately, not to "fix" one clip.
2. **Object parenting.** A mesh parented to a bone (`Parent → Bone`) follows that bone without
   skinning. Meshes that need deformation use an Armature modifier plus vertex groups, not bone
   parenting.

## Step 3 — retargeting: match the rest poses

Retargeting fails when source and target skeletons disagree about rest pose (T-pose vs A-pose vs a
custom bind), bone names, or bone orientation. Confirm which clip you have before mapping:

- **Mixamo** — download the model in **T-pose** and pick "Without Skin" when you only need the
  animation. Choose in-place clips for code-driven movement and root-motion clips only when the
  engine consumes root motion.
- **Unity Humanoid** — the Avatar is the retarget contract: valid humanoid mapping, correct T-pose,
  and "Copy From Other Avatar" for every clip from the same character. Generic rigs retarget only
  between identical hierarchies.
- **Godot 4.3+** — `SkeletonProfileHumanoid` + `BoneMap` + `RetargetModifier3D`; confirm the
  `Skeleton3D` rest pose matches the imported mesh, and check modifier order.
- **three.js** — retarget with `SkeletonUtils.retargetClip(target, source, clip, { hip, names })`;
  bone names must be mapped explicitly when the two rigs differ, and the target skeleton's rest
  pose must match the mesh the animation is applied to.
- **Unreal** — IK Retargeter asset, chain mapping, and "Set Retarget Pose From Mesh" when the source
  and target rest poses differ.

Do not "fix" a retarget mismatch by keyframing corrections into every clip. Fix the mapping or the
source rest pose; otherwise every future clip repeats the bug.

## Step 4 — engine-side causes that survive a correct asset

- **Unity** — "Optimize Game Objects" removes bone transforms from the hierarchy, so scripts that
  look up bones by name break; cache references before optimizing or list extra transforms in the
  importer. Also check animation type (Humanoid vs Generic), root motion settings, and
  `SkinnedMeshRenderer.updateWhenOffscreen` for characters that vanish off-camera.
- **Godot** — `Skeleton3D` has a rest pose and a live pose; a stale pose looks like a broken rig.
  Confirm the `MeshInstance3D` points at the right skeleton and that a `SkeletonModifier3D` is not
  overwriting bone poses.
- **three.js** — clone skinned meshes with `SkeletonUtils.clone()`, never `Object3D.clone()`; each
  instance needs its own `Skeleton`. Four influences per vertex, and set
  `frustumCulled = false` (or a generous bounding sphere) when the mesh deforms far outside its
  bind-pose bounds.
- **glTF** — `JOINTS_0` indices are relative to `skin.joints`, weights must sum to 1, and
  `inverseBindMatrices` encode the bind pose. A mismatch here produces exactly the "rotates around
  the wrong pivot" symptom.

## Verification checklist

1. Re-import the exported asset into Blender and in the target engine; both must deform identically.
2. Rotate one shoulder and one hip ±45° in a test pose. No spikes, no candy-wrapper, no gap at the
   seam.
3. Play the full animation set, including the longest clip; check feet, hands, shoulder and neck.
4. Confirm influences ≤ 4, weight sums = 1, and every joint index resolves in `skin.joints`.
5. Check the character at gameplay distance and on the target device — small weight errors are
   invisible in a close-up but obvious in silhouette.
6. Add one golden character pose or screenshot to the asset QA checklist so the same regression is
   caught next import.

## Anti-patterns

- Editing engine-side bone transforms to compensate for a broken source rig.
- Rescaling the character object at runtime to fix proportions; scale after binding shears the mesh.
- Mixing clips from two avatars with different rest poses on one skeleton.
- Shipping a model with un-normalized weights and more than four influences.
- Treating an animator state bug as a rigging bug — if the pose is right but never reached, check
  `unity-animation` or `godot-animation` instead.
