---
title: MechLab
subtitle: Interactive sandboxes for teaching mechanical engineering
kind: Whitepaper
version: 1.0
date: October 2026
author: NiMechESa FUNAAB
for: Department of Mechanical Engineering, Federal University of Agriculture, Abeokuta
cover: ../public/images/gear-fallback.webp
---

## Summary

MechLab is a set of interactive sandboxes for teaching mechanical engineering, built into the NiMechESa FUNAAB website. Each sandbox is a working model of one topic: a beam with its supports and loads, a pipe network with its pumps, a chain of masses, springs and dampers, a thermodynamic cycle, a Reynolds apparatus, or a field of flow. A lecturer builds the system in front of the class and changes a value, and the results, the diagrams, a 2D drawing and a 3D model all update at once. The equations are shown with the current numbers substituted, so the class sees the working as well as the answer.

Six sandboxes are available today, covering four of the six core courses: Strength of Materials, Fluid Mechanics, Applied Thermodynamics and Mechanics of Machines. Every solver is a small, self-contained function that was checked against textbook answers before any screen was built for it, and 261 automated tests pass. MechLab runs in any modern browser, with nothing to install and no account to create.

This paper sets out the teaching problem MechLab addresses, how it is designed, what each sandbox does, how its results are verified, where its limits are, and what comes next.

## 1. The problem

Mechanical engineering is a subject about response. Load a beam and it bends. Open a valve and the flow changes regime. Raise the compression ratio and the efficiency climbs. What a lecturer wants students to understand is these relationships: what changes when something else changes, by how much, and why.

The usual tools of a lecture show none of that movement.

- **A worked example gives one answer for one set of numbers.** Asking "what if the load moves onto the overhang?" means solving the problem again, which a lecture rarely has time for.
- **Slides and textbook figures are static.** A bending-moment diagram cannot show how it reshapes as a support moves; a T–s diagram cannot show the cycle stretching as the boiler pressure rises.
- **Laboratory apparatus shows real behaviour, but stays in the laboratory.** It is expensive and shared between large classes. A Reynolds apparatus or a vibration rig cannot be brought into a lecture hall, and a student cannot take one home.
- **Professional software is built to produce answers, not to explain them.** Finite-element packages, MATLAB and equation solvers are licensed and take time to learn, and they hide the working that a student is meant to learn.

As a result, students learn the procedure for a calculation more readily than the behaviour of the system it describes. A student can find $M_\text{max} = wL^2/8$ for a simply supported beam and still be unable to say what happens to it when one end is fixed.

## 2. What MechLab is

MechLab gives each topic a sandbox: a model of the system that the lecturer and the students can build and change directly. In a sandbox you can:

- **Build the system.** Add, remove, drag and edit its parts: supports and loads on a beam, pipes, junctions and pumps in a network, masses, springs and dampers, the processes of a cycle.
- **Change any value** with a slider or by typing it, and see every result update immediately.
- **See it two ways.** A clean 2D drawing for explanation and a realistic 3D model for intuition, both showing the same system. **V** switches between them.
- **Read the results** in tables and charts: shear-force, bending-moment and deflection diagrams, Moody and pump-curve charts, T–s and P–v diagrams, displacement–time plots.
- **Follow the working.** A Formulas tab shows the governing equations with the current values substituted, in the notation used in class.
- **Start from a textbook case.** Every sandbox has presets for the standard examples, such as a propped cantilever, the three-reservoir problem, an Otto cycle or flow round a cylinder.
- **Present it.** Presentation mode (**P**) fills the screen with large type and a high-contrast dark theme that reads well on a projector.
- **Keep it.** Save the system as a small file and load it again for the next lecture, or hand it to students as an exercise.

Below each sandbox are short lesson notes on its topic, with the theory and equations written out, so a student who opens it alone has the background to hand.

MechLab is part of the NiMechESa FUNAAB website. The lab is at `/lab`, organised by course, and each module has its own address, such as `/lab/strength-of-materials/beams`.

## 3. Design principles

### 3.1 The system is data

Every sandbox is built around one description of the system, held as plain data: for a beam, its length, material, cross-section, supports and loads; for a cycle, its fluid, its starting state and its chain of processes. Nothing else is stored. The solver reads that description and returns the results, and the 2D drawing, the 3D model, the charts and the formulas are all drawn from the description and the results.

![Figure 1. One system, many views. Every edit changes the data, and the solver and every view update from it.](figures/system-as-data.svg)

This matters for teaching in three ways. The views can never disagree with each other or with the numbers, because there is only one source. Every change, whether a dragged support, a slider or a loaded file, takes the same path, so the response is always immediate. And a whole lecture's setup can be saved as one small file and restored exactly.

### 3.2 The working is shown

A sandbox that only produced answers would teach little more than a calculator. MechLab shows its working: each result comes with the equation that produced it, with the live values substituted. When the class changes a load, the reaction, the bending moment and the formula linking them change together.

MechLab follows the notation and sign conventions of the textbooks used in the department, and states them on screen. Beams take loads positive downward, applied couples positive anticlockwise and sagging moments positive. Flow kinematics follows R. K. Bansal: $u = -\partial\phi/\partial x$, $v = -\partial\phi/\partial y$, $u = -\partial\psi/\partial y$ and $v = \partial\psi/\partial x$.

### 3.3 Verified before it is drawn

The calculations live in solver functions that are separate from the screen. Each takes a system and returns results, with no side effects, which makes it easy to test. Every solver was tested against known textbook answers before any interface was built for it, and the tests run again on every change (Section 6).

### 3.4 Realistic, not schematic

Students recognise what they have seen. Where it helps understanding, the 3D views look like the real apparatus: dye threads in a glass pipe that run straight, then flicker, then break up as the flow becomes turbulent; paddle wheels that turn only where the fluid rotates; a beam that visibly sags under its load. The 3D view presents the solver's results. It is not a separate analysis and does not run finite-element or CFD calculations.

### 3.5 Runs anywhere

All the calculation happens in the browser, on the user's own device. There is nothing to install and no account to create, and MechLab stores nothing about the people who use it. A lecturer needs a laptop, a projector and a browser; a student needs a phone or a laptop. Saved systems are ordinary files that the user keeps.

## 4. The sandboxes

| Course | Sandbox | What it covers |
|---|---|---|
| Mechanics of Machines | Vibration | Mass–spring–damper systems with any number of degrees of freedom: free and forced vibration, natural frequencies and mode shapes, resonance, vibration absorbers |
| Strength of Materials | Beams | Reactions, shear force, bending moment, deflection and bending stress, for determinate and indeterminate beams |
| Fluid Mechanics | Types of flow | Reynolds' experiment with live dye: laminar, transitional and turbulent flow; steady and unsteady, uniform and non-uniform, rotational and irrotational, compressible and incompressible flow |
| Fluid Mechanics | Flow kinematics | Stream function, velocity potential and flow nets; continuity in three dimensions; rotation, vorticity and circulation |
| Fluid Mechanics | Pipe systems | Bernoulli and the energy lines, friction and minor losses, series, parallel and branching networks, pumps and operating points |
| Applied Thermodynamics | Power cycles | Otto, Diesel, Brayton, Carnot and Rankine cycles, with real steam properties |

### 4.1 Vibration

*Mechanics of Machines · `/lab/mechanics-of-machines/vibration`*

Build a chain of masses joined by springs and dampers between fixed walls, and drive any mass with a harmonic force $F_0 \sin \omega t$. MechLab assembles the mass, damping and stiffness matrices of $M\ddot{x} + C\dot{x} + Kx = F(t)$, finds the natural frequencies, damping ratios and mode shapes, and integrates the motion in time (fourth-order Runge–Kutta), so the masses move on screen while a displacement–time plot is drawn beneath them. Under forcing, the Formulas tab works out the steady-state amplitude.

Use it to show the effect of damping on free vibration, resonance as the forcing frequency approaches a natural frequency, the mode shapes of a two- or three-mass system, and a tuned absorber cancelling the motion of the mass it protects.

**Presets:** 1-DOF damped free vibration · 1-DOF forced (resonance) · 2-DOF fixed–fixed · 3-DOF chain (fixed–free) · tuned vibration absorber.

### 4.2 Beams

*Strength of Materials · `/lab/strength-of-materials/beams`*

Place pin, roller and fixed supports, point loads, applied couples and uniform, triangular or linearly varying distributed loads anywhere on a beam, then choose its material and a rectangular, circular or I-section. MechLab draws the shear-force, bending-moment and deflection diagrams, marks the maximum values and where they occur, and reports the reactions, the maximum bending stress $\sigma = Mc/I$ and the factor of safety against yield.

The solver uses the stiffness (finite-element) method, so statically indeterminate beams, such as a propped cantilever or a beam continuous over three supports, are handled exactly like determinate ones. A beam that cannot carry load, because its supports form a mechanism, is flagged with an explanation instead of being given a wrong answer.

**Presets:** simply supported with a central point load, a uniform load or a triangular load · cantilever with an end load · overhanging I-section beam · propped cantilever (indeterminate) · two-span continuous beam.

### 4.3 Pipe systems

*Fluid Mechanics · `/lab/fluid-mechanics/pipe-systems`*

Connect reservoirs, junctions with draw-offs and free outlets using pipes and pumps. Each pipe has a length, diameter, roughness and fittings (entrances, elbows, valves and tees with standard loss coefficients). MechLab solves the whole network at once for the flow in every pipe and the head at every junction, using the global gradient (Newton) method that EPANET uses, with Darcy–Weisbach friction from the Colebrook–White equation, or a fixed $f$ for problems that say "assume $f = 0.02$".

It draws the energy and hydraulic grade lines along the pipes, marks the selected pipe on a Moody chart, and plots each pump's curve against the system curve to show where they meet. Changing the pump speed demonstrates the affinity laws.

**Presets:** reservoir draining through a pipe · pipes in series (reducer) · pipes in parallel · the three-reservoir problem · pumped lift and its operating point · pump speed change (affinity laws). **Fluids:** water at 20 °C and 60 °C, SAE 30 oil, glycerin. **Pipe materials:** smooth (PVC, glass), commercial steel, galvanised iron, cast iron, concrete.

### 4.4 Power cycles

*Applied Thermodynamics · `/lab/applied-thermodynamics/cycles`*

A cycle is described the way a textbook describes it: a starting state, then a chain of processes (isentropic, constant-pressure, constant-volume, isothermal or throttling), each ending at a stated target such as a pressure ratio, a compression ratio, a temperature, a heat addition or a steam quality. MechLab works through the chain state by state, checks that the cycle closes, and reports the heat and work of every process, the net work and thermal efficiency, and the mean effective pressure of a piston engine or the back-work ratio of a gas turbine. The cycle is drawn on T–s and P–v diagrams whose state points can be dragged, and as a schematic of its devices or its piston and cylinder.

The working fluid is either an ideal gas with constant specific heats (air, helium or argon, on the cold-air standard) or water and steam from the IAPWS-IF97 industrial formulation, so Rankine cycles use real steam properties without reading tables by hand. Compressor, pump and turbine efficiencies can be set to show the cost of irreversibility.

**Presets:** Otto · Diesel · ideal Brayton · Brayton with compressor and turbine losses · Carnot · simple ideal Rankine · Rankine with turbine and pump losses · Rankine with reheat.

### 4.5 Types of flow

*Fluid Mechanics · `/lab/fluid-mechanics/flow-types`*

A virtual Reynolds apparatus. A head tank feeds a glass pipe through a bell-mouth, needles release threads of dye into the flow, and small paddle wheels show where the fluid rotates. The pipe can be straight, tapered or stepped. The flow can be steady, ramped (a valve being opened) or pulsating, and the fluid can be water, oil, glycerin, or air at high speed.

As the flow rate rises past a Reynolds number of 2000, the dye thread begins to break up in puffs; above 4000 it mixes across the whole pipe. The sandbox computes the Reynolds number and regime, the entrance length, the developing velocity profile (parabolic in laminar flow, the $1/n$ power law in turbulent flow), the vorticity across the pipe and, for a gas, the Mach number and the change in density. It then names the type of flow on screen: steady or unsteady, uniform or non-uniform, laminar, transitional or turbulent, rotational or irrotational, compressible or incompressible, and one-, two- or three-dimensional.

The turbulent motion of the dye uses synthetic turbulence that conserves volume, so neighbouring dye particles move together in eddies as they do in the real experiment. It is a visual model, not a simulation of turbulence.

**Presets:** laminar, transitional and turbulent flow · opening the valve (unsteady) · pulsating flow · a contraction (non-uniform flow) · the entrance region and its irrotational core · an air duct at high speed (compressible).

### 4.6 Flow kinematics

*Fluid Mechanics · `/lab/fluid-mechanics/kinematics`*

A flow table on which elementary flows are combined: uniform flow, sources and sinks, free and Rankine vortices, doublets, solid-body rotation and shear flow. A lecturer can also type a field directly, as a stream function $\psi$, a velocity potential $\phi$, or velocity components $u$, $v$ and $w$ in three dimensions, written as they appear in the textbook, such as `2xy` or `5(x^2 - y^2)`. Typed fields are read by a small expression parser and are never run as code.

MechLab draws the streamlines and equipotential lines (the flow net). At any chosen point it reports the velocity, the acceleration, the linear and angular deformation, the rotation and vorticity, and whether continuity holds. Round any circle or rectangle it computes the circulation and the net outflow, and shows that Stokes' theorem holds. Markers placed in the flow make these ideas visible: a dyed square of fluid that stretches and turns, a floating paddle wheel, a dye rake, and a control-volume cube for continuity in three dimensions. Uniform flow plus a doublet gives flow round a cylinder; adding a vortex makes the cylinder spin and produces the lift $\rho U \Gamma$.

**Presets:** uniform flow · source and sink · Rankine half-body · flow round a cylinder · spinning cylinder with circulation and lift · free, forced and Rankine vortices · corner flow $\psi = 2xy$ · shear flow · a three-dimensional field from Bansal · a pulsing source (unsteady flow).

## 5. A lecture with MechLab

A Strength of Materials lecture on bending might run like this.

1. The lecturer opens the Beams sandbox, loads the "simply supported, uniform load" preset and presses **P**. The class sees the beam, its diagrams, and $M_\text{max} = wL^2/8$ with the numbers in.
2. The lecturer derives the result on the board, and the class checks it against the sandbox.
3. "What happens if we fix the left end?" One click changes the support. The beam becomes a propped cantilever, a hogging moment appears at the wall, and the largest sagging moment falls to $9wL^2/128$. The class sees the answer before deriving it.
4. The lecturer drags the right support inward to create an overhang, and the class watches the moment over the support change sign.
5. **V** shows the same beam in 3D, sagging under its load.
6. The lecturer saves the system and shares the file. Students open it on their own phones or laptops, change the load and the section, and answer questions set on it.

Outside class, the presets serve as worked examples, and students can check their own hand calculations against a sandbox set up the same way.

| Key | Action |
|---|---|
| **V** | Switch between the 2D and 3D views |
| **P** | Presentation mode |
| **Del** | Delete the selected part |
| **Esc** | Cancel, or deselect |
| **Space** | Play or pause (vibration, power cycles, types of flow) |
| **R** | Restart (vibration, types of flow) |
| **D** | Release a dye line (types of flow) |

## 6. Accuracy and verification

A teaching tool that gives a wrong answer does more harm than no tool at all, so MechLab is built to be checked.

- **The maths is separate from the screen.** Each solver is a pure function: a system goes in, results come out, and nothing else is touched.
- **Textbook answers first.** Each solver was tested against closed-form results and worked examples before any interface was built for it.
- **Physical checks as well as numbers.** The tests also check laws that must always hold: every cycle closes with $\sum q = \sum w$; shear force and bending moment return to zero past the end of a beam; every velocity profile carries the stated flow; streamlines and equipotentials cross at right angles; an undamped system conserves energy.
- **Run on every change.** The suite currently has 261 tests in 28 files, all passing (October 2026).
- **Saved files are checked.** A loaded file is validated field by field, so a damaged or hand-edited file is rejected with a clear message instead of producing wrong results.

A selection of the checks:

| Sandbox | Case | Expected result |
|---|---|---|
| Vibration | 2 equal masses, 3 equal springs, fixed–fixed | $\omega = \sqrt{k/m}$ and $\sqrt{3k/m}$, mode shapes ${[1, 1]}$ and ${[1, -1]}$ |
| Vibration | Undamped absorber tuned to $\omega = \sqrt{k_2/m_2}$ | Main mass stationary, $X_1 = 0$ |
| Beams | Propped cantilever, uniform load | $R_B = 3wL/8$, $M_A = -wL^2/8$, $M_\text{max} = 9wL^2/128$ at $5L/8$ |
| Beams | Fixed–fixed, central point load | $M_\text{end} = -PL/8$, $v_\text{max} = PL^3/192EI$ |
| Beams | Two equal spans, uniform load | Middle reaction $10wL/8$, $M = -wL^2/8$ over it |
| Pipe systems | Moody chart, $Re = 10^5$, $\varepsilon/D = 0.001$ | $f \approx 0.022$ |
| Pipe systems | Laminar oil flow | Hagen–Poiseuille, $h_f = 128\mu LQ/\pi\rho g D^4$ |
| Pipe systems | Three-reservoir problem | Agrees with a hand iteration on the junction head |
| Power cycles | Otto, $r = 8$, $k = 1.4$ | $\eta = 56.5\%$ |
| Power cycles | Diesel, $r = 16$, $r_c = 2$ | $\eta = 61.4\%$ |
| Power cycles | Ideal Brayton, $r_p = 8$ | $\eta = 44.8\%$ |
| Power cycles | Simple ideal Rankine, 3 MPa, 350 °C, 75 kPa | $\eta \approx 26.0\%$ |
| Steam properties | Saturated water and steam at 100 kPa | $h_f \approx 417.5$ kJ/kg, $h_g \approx 2675$ kJ/kg |
| Types of flow | $D_1 = 10$ cm, $D_2 = 15$ cm, $V_1 = 5$ m/s (Bansal) | $Q = 0.03927$ m³/s, $V_2 = 2.22$ m/s |
| Types of flow | Turbulent 1/7 power law | $V/u_\text{max} = 0.817$ |
| Types of flow | Isentropic gas flow, $M = 0.5$ | $A/A^* = 1.340$ |
| Flow kinematics | $\psi = 2xy$ at $(2, 3)$ | $u = -4$, $v = 6$, speed $7.21$, irrotational |
| Flow kinematics | $\mathbf{V} = x^2y\,\mathbf{i} + y^2z\,\mathbf{j} - (2xyz + yz^2)\,\mathbf{k}$ at $(2, 1, 3)$ (Bansal) | Satisfies continuity; speed $21.59$, acceleration $126.18$ |

### Limits of version 1

MechLab is a teaching tool, and each model has a stated scope.

- **3D views** present the solver's results. They are not finite-element or CFD analyses.
- **Beams** are straight Euler–Bernoulli beams with uniform $EI$, small deflections and no axial load.
- **Vibration** covers linear, one-dimensional chains of lumped masses with harmonic forcing.
- **Pipe systems** cover steady, incompressible flow. Between $Re = 2000$ and $4000$ the friction factor is blended across the transition and the regime is flagged.
- **Power cycles** use ideal gases with constant specific heats, and steam up to 16.5 MPa; the near-critical and high-temperature regions of IAPWS-IF97 (regions 3 and 5) are not included.
- **Types of flow** uses a simplified model of the entrance region, and its turbulence is visual.
- **Flow kinematics** is two-dimensional ideal flow, plus typed three-dimensional fields shown in a plane.

## 7. How it is built

This section is for technical readers.

MechLab is written in TypeScript with Next.js and React. Each system is held in a Zustand store; 2D views are SVG, 3D views use three.js through react-three-fiber, equations are typeset with KaTeX, lesson notes are MDX, saved files are validated with Zod, and the tests run on Vitest. The code is organised by layer rather than by feature, and every module follows the same pattern.

| Layer | Where | Role |
|---|---|---|
| Solvers and properties | `lib/solvers`, `lib/properties` | Pure maths, each with its own tests; ideal-gas and IAPWS-IF97 steam properties |
| Formulas | `lib/formulas` | Equations as LaTeX with the live values substituted |
| Layout | `lib/layout` | Drawing geometry shared by the 2D and 3D views |
| Presets and schemas | `lib/presets`, `lib/schemas` | Textbook starting systems; validation of saved files |
| State | `store` | The system as data, the selection and the view mode; live simulation state |
| Views and controls | `components/viz`, `components/controls`, `components/shared` | 2D and 3D views, charts, toolbars, property panels, presentation mode |

A saved system is a small JSON file that names its module and format version, then holds the system itself:

```text
{ "module": "beam", "version": 1, "system": { "length": 6, "E": 200e9, "section": {…}, "supports": […], "pointLoads": […], … } }
```

Adding a module means defining its system type, writing and testing its solver, and only then building its views and controls.

## 8. Roadmap

New modules are added one at a time. Each is verified against textbook answers and reviewed before the next begins, and the order follows what lecturers need most.

**Next:** the vapour-compression refrigeration cycle with R-134a, built on the power-cycles sandbox.

**Planned modules, by course:**

| Course | Modules |
|---|---|
| Strength of Materials | Torsion · stress and strain · Mohr's circle · columns |
| Mechanics of Machines | Gear trains · cams · governors · balancing |
| Machine Design | Shafts · keys · bearings · springs · bolted joints · gears |
| Automobiles | Engine cycle · transmission and gear ratios · braking · quarter-car suspension · steering geometry |
| Applied Thermodynamics | Refrigeration cycle |

**Beyond version 1.** Some useful features would need a server, which version 1 deliberately avoids: a class link that puts the lecturer's system on every student's device, or assignments with submitted answers. Whether to build them is a decision for the department and the association.

## 9. Taking part

MechLab improves fastest when it is used in real lectures.

- **Lecturers:** use a sandbox in a lecture and tell us what worked and what did not; check its results against your notes and report any difference; send worked examples from your course, which become new tests and presets; and tell us which module your course needs next.
- **Students:** report anything that looks wrong, and suggest what would help you learn a topic.

Feedback can be sent through the contact page of the NiMechESa FUNAAB website.

## References

1. R. K. Bansal, *A Textbook of Fluid Mechanics and Hydraulic Machines*. Laxmi Publications, New Delhi.
2. O. Reynolds, "An experimental investigation of the circumstances which determine whether the motion of water shall be direct or sinuous, and of the law of resistance in parallel channels", *Philosophical Transactions of the Royal Society of London* 174 (1883), 935–982.
3. C. F. Colebrook, "Turbulent flow in pipes, with particular reference to the transition region between the smooth and rough pipe laws", *Journal of the Institution of Civil Engineers* 11 (1939), 133–156.
4. L. F. Moody, "Friction factors for pipe flow", *Transactions of the ASME* 66 (1944), 671–684.
5. S. E. Haaland, "Simple and explicit formulas for the friction factor in turbulent pipe flow", *Journal of Fluids Engineering* 105 (1983), 89–90.
6. E. Todini and S. Pilati, "A gradient algorithm for the analysis of pipe networks", in *Computer Applications in Water Supply*, Vol. 1, Research Studies Press (1988), 1–20.
7. L. A. Rossman, *EPANET 2 Users Manual*. U.S. Environmental Protection Agency, EPA/600/R-00/057 (2000).
8. International Association for the Properties of Water and Steam, *Revised Release on the IAPWS Industrial Formulation 1997 for the Thermodynamic Properties of Water and Steam* (IAPWS R7-97, 2012).
