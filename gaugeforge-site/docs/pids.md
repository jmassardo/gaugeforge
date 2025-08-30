---
layout: doc
title: PIDs
permalink: /docs/pids/
---

Provide your PID YAML here. Example:

```yaml
version: '1.0'
description: Example PID set
pids:
  010C:
    name: Engine RPM
    description: Engine speed
    unit: rpm
    formula: ((A*256)+B)/4
    minValue: 0
    maxValue: 8000
    responseBytes: 2
    updateRate: fast
```

Lorem ipsum dolor sit amet, consectetur adipiscing elit.
