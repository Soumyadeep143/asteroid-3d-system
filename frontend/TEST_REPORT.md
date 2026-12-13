
## Lower-end Android: method, and why the numbers are not yet usable

`npm run qa:android` emulates a 360x800 Android phone at DPR 2 with the CPU
throttled 4x (Lighthouse's mobile multiplier) and reports frame rate, long tasks
and the worst long task while the orrery runs.

Emulation only, and a floor rather than a measurement: the WebGL context in this
container is software (SwiftShader), not a mobile GPU, and the container has a
single CPU. On 14 Dec at 01:38 the host sat at load average 1.68 on 1 CPU, and
the unchanged deployed build reported TBT 17,610 ms and 26.8 fps at 4x throttle,
against 148 ms and a 67 performance score on the same URL earlier in the
evening. The app did not change between those runs; the machine's available CPU
did. No Android performance figure is reported until it is measured on a quiet
host or a real device, and any figure carries the load average with it.
