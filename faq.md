---
title: "FAQ"
layout: single
classes: wide top-page
lang: en
lang-ref: faq
permalink: /faq/
---

<div class="faq-list" markdown="1">

<details class="faq-item" markdown="1">
<summary>Which task systems does the workflow support, and how do I select one?</summary>

ACNN-CSP supports **Slurm, Torque and single-node Bash**. Select the task system when deploying:

- `-S slurm`: Slurm, the default.
- `-S torque`: Torque.
- `-S bash`: direct execution on one allocated node or dedicated server.

The workflow uses `acnn_sbatch`, `acnn_wait` and `acnn_limitjob` for submission and monitoring. Set job cores and concurrency to match the available resources. See the [CSP tutorial]({{ '/tutorials/crystal-structure-prediction/' | relative_url }}) for deployment and resource settings.

To support another task system, update `acnn_scheduler` and the corresponding workflow scripts, or contact the developers.

</details>

<details class="faq-item" markdown="1">
<summary>What are atomic volume and minimum bond length used for? How should I set them?</summary>

Atomic volume sets the initial cell-size scale for generated structures. The workflow estimates it from the composition and target pressure, so it normally does not need to be entered manually. To adjust the starting volume, edit `volume_scale` in the selected generation script.

For online random generation, pair-distance constraints are set by the `DIST` table in `RELAX/dyn_online_calypso_acnn` or `RELAX/dyn_online_pyxtal_acnn`. Relaxation safety checks use `min_bonds` in `in.seed`, multiplied by `bonds_scale`:

```bash
min_bonds="Sr-Sr=2.075,Sr-B=1.671,B-B=1.267"
bonds_scale=".7"
```

Choose pair distances with reference to known or relaxed structures at the target pressure. Check why structures enter `LIM`: frequent rejections may reflect the model or overly restrictive cutoffs. Generation constraints and relaxation safety thresholds can be adjusted separately.

</details>

<details class="faq-item" markdown="1">
<summary>How should I set <code>RSS/comp.txt</code>? Can I add compositions later?</summary>

Use two columns: the full-cell chemical formula and the total candidate count requested for that formula in each online search iteration:

```text
# formula  structures
SrB        10
SrB2       10
Sr2B5      10
```

Identical formula strings are merged by summing their counts. `SrB2` and `Sr2B4` request different cell sizes. The count is per iteration, not per batch or a DFT-labeling quota.

During iteration-0 initialization, the total is controlled separately by `total_structures` in `DFT/init_online`; the second column is used for subsequent online searches.

You can add compositions or change counts before the next relaxation queue is created. Online mode generates structures for the updated requests. Editing `comp.txt` does not change an already-created queue. When extending into a new composition region, check that the DFT training data cover it.

</details>

<details class="faq-item" markdown="1">
<summary>How can I assess convergence in an ACNN crystal structure search?</summary>

**Stability as the search population increases**

In online mode, gradually increase the number of structures requested for each composition in `RSS/comp.txt` and continue the active-learning iterations. If the expanded search repeatedly finds the same low-enthalpy structures, and DFT validation of new candidates neither lowers the minimum enthalpy nor changes the convex hull, this provides evidence that the search is approaching convergence.

**Using `LIM` as a supporting indicator**

`RELAX/IT*/LIM` contains structures that trigger the bond-length or pressure safety limits. If their fraction of the structures actually sampled remains low and stable as the search population increases, this can support an assessment that the search is becoming more stable. However, a small number of `LIM` structures alone does not establish convergence. Changes in safety-check parameters, including `bonds_scale`, should also be considered when comparing iterations.

</details>

<details class="faq-item" markdown="1">
<summary>Why are structure counts uneven across compositions, and how can I increase sampling?</summary>

Online post-processing selects compositions using their energy relative to the convex hull. The controls are near the top of `RELAX/ppr_online`:

```bash
ncomp=120
nstruct=5
```

`ncomp` limits the number of compositions selected, and `nstruct` limits the number of structures per selected composition. Deduplication also removes repeated candidates and candidates matching historical PD structures. Some compositions therefore contribute fewer new structures, or none. Failed DFT calculations and data filtering can further reduce the final XSF counts.

To explore a particular composition more thoroughly, increase its requested count in `RSS/comp.txt`; offline mode can use more candidates of that composition in `RSS/Base`. Increase `ncomp` to broaden composition coverage or `nstruct` to retain more eligible structures per composition. These are selection limits, so final labeled-data counts need not be equal.

</details>

</div>
