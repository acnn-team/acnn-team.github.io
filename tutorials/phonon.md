---
title: "Harmonic phonon calculations with ACNN"
layout: single
classes: wide
lang: en
lang-ref: phonon
sidebar:
  nav: "docs"
---

After a [crystal structure search]({{ '/tutorials/crystal-structure-prediction/' | relative_url }}), the convex hull identifies phases that are thermodynamically stable against decomposition into the competing phases considered at a given pressure. What happens if the atoms move slightly away from equilibrium? This tutorial uses second-order force constants to assess dynamical stability in the harmonic approximation. It does not include anharmonic effects.

The active-learning workflow trains a potential on a range of local atomic environments as it explores different compositions and structures. You can use that potential directly to predict forces on displaced atoms and screen several candidates quickly. Here we calculate phonons for SrB₄ and SrB₆ at 50 GPa and compare the frequencies with DFT.

## Prepare the structures and model

Select the SrB₄ and SrB₆ structures from `PD/IT47/` and save them as `SrB4.res` and `SrB6.res`. Copy the model from the same iteration, `POT/IT47/model-restart/model-100000`, into the directory containing both files.

Here, IT47 is the 47th iteration of the Sr–B search at 50 GPa. For your own system, choose a model trained on structures that cover the local environments of the phases you want to test.

## Calculate the harmonic phonon dispersion

The following commands relax the cell and atomic positions at 50 GPa, then use the [Phonopy finite-displacement method](https://phonopy.github.io/phonopy/formulation.html) to calculate the phonon dispersion and density of states.

```console
$ acnn_phonon model-100000 SrB4.res -p 50 --supercell 2 2 2 --mesh 60 60 60 -o SrB4.phonon
$ acnn_phonon model-100000 SrB6.res -p 50 --supercell 2 2 2 --mesh 60 60 60 -o SrB6.phonon
```

## Check dynamical stability and compare with DFT

Open `band_dos.png` and look for imaginary modes, shown as negative frequencies. For both SrB₄ and SrB₆, `summary.json` reports `stable_on_sampled_qpoints`, indicating no significant imaginary modes at the sampled q points.

The figure compares the harmonic phonon dispersions and densities of states of SrB₄ and SrB₆ at 50 GPa calculated with ACNN (red) and DFT (black) using 2 × 2 × 2 supercells.

![Harmonic phonon dispersions of SrB₄ and SrB₆ at 50 GPa with DFT in black and ACNN in red]({{ '/assets/images/phonon/SrB-50GPa-comparison.png' | relative_url }})
{: style="display: block; width: 90%; max-width: 820px; min-width: min(100%, 560px); margin: 1.5em auto;" }

For more accurate phonon frequencies, fine-tune the ACNN potential using DFT forces from small atomic displacements around the relaxed structure, then verify the resulting phonon dispersion against DFT.
