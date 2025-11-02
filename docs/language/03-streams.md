# Streams

A **stream** is a sequence of values that flows through a module. Streams can carry different types of data, and their
behavior depends on their **stream type**. Streams are the primary way to represent **audio signals**,
**control values**, and **events** (such as MIDI).

| Stream Prefix | Name       | Description                                                                 | Default Rate   |
|---------------|------------|-----------------------------------------------------------------------------|----------------|
| `~`           | Continuous | Streams of continuous numeric values (e.g., audio samples).                 | `audioRate`    |
| `@`           | Control    | Streams of control values (e.g., knobs, automation, LFOs). Buffer holds the last value. | `controlRate` |
| `$`           | Event      | Streams of discrete events (e.g., MIDI messages, NoteOn/NoteOff).            | n/a            |

---

## Reading Streams

- Streams can be **read multiple times** inside a module without consuming them.
- Control streams maintain their **current value**, which can be accessed inside pipelines **without the `@` prefix** for readability.

---

## Stream Constructors

New streams can be created directly inside a module:

- Continuous stream:

  ~out = ~()

  Produces silence (0.0) by default.

- Control stream with a default value:

  @cutoff = @(1000.0)  
  @resonance = @(0.5)

### Special constructors

    AudioRatePhase(frequency)

---

## Pipelines

Pipelines transform streams step by step. They start from a **source** stream and apply operators in sequence.  
Operators are written using the pipe syntax.

### `|>` map
Apply a function to every value in the stream.

    ~out = ~in
      |> x -> x * gain

Is the same as

    ~out = ~in
      |> $ * gain   # $ represents the current value

Is the same as

    ~out = ~in
      |> * gain


---

### `|/` filter
Filter stream values or events by a predicate.

    $noteOns = $midiIn
      |/ msg -> msg.type == NoteOn

Is the same as

    $noteOns = $midiIn
      |/ $.type == NoteOn

A filtered out value on a control stream leads the control stream to keep the previous value.

---

### `|=` and `|?` match
Pattern match on events or control changes, branching by type or condition.

    $out = $midiIn
      |=
        |? NoteOn  -> ...
        |? NoteOff -> ...
      |> ...
        

---

### `|-` branch
Duplicate the stream into multiple branches. Each branch can modify the stream independently. Branches can be projected
into the future by adding a physical or musical time vale. 
Branches must be recombined using `: ` followed by an expression to combine the values.

    ~out = ~in
      |-     in -> in
      |-29ms in -> in * 0.7
      |-37ms in -> in * 0.6
      |-41ms in -> in * 0.5
      : sum

    ~out = ~in
      |-      in -> in
      |-1beat in -> in * 0.7
      |-2beat in -> in * 0.6
      |-3beat in -> in * 0.5
      : sum

---

### `|-->` let-binding
Give the current stream value a name to reuse it further down the pipeline.

    ~out = ~in
      |--> dry
      |-200ms x -> x * 0.8
      : sum(dry)
