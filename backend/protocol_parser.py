"""
Protocol Parser - Converts markdown protocol to JSON ontology with graph structure.

The ontology supports:
- Nodes: symptoms, diagnoses, medications, procedures
- Edges: symptom→suggests→diagnosis, diagnosis→treated_by→medication, etc.
- SNOMED/ICD10/RxNorm codes embedded where available
"""

import re
import json
from pathlib import Path
from typing import Optional
from dataclasses import dataclass, field, asdict


@dataclass
class Node:
    id: str
    type: str  # symptom, diagnosis, medication, vital_sign
    name: str
    display: str
    snomed: Optional[str] = None
    icd10: Optional[str] = None
    rxnorm: Optional[str] = None
    properties: dict = field(default_factory=dict)


@dataclass
class Edge:
    source: str
    target: str
    relation: str  # suggests, treated_by, contraindicated_if, requires_workup, etc.
    properties: dict = field(default_factory=dict)


@dataclass
class DecisionTree:
    id: str
    name: str
    content: str


@dataclass
class ProtocolOntology:
    version: str
    domain: str
    nodes: list[Node]
    edges: list[Edge]
    decision_trees: list[DecisionTree]
    vital_signs: dict
    red_flags: list[str]

    def to_dict(self):
        return {
            "version": self.version,
            "domain": self.domain,
            "nodes": [asdict(n) for n in self.nodes],
            "edges": [asdict(e) for e in self.edges],
            "decision_trees": [asdict(d) for d in self.decision_trees],
            "vital_signs": self.vital_signs,
            "red_flags": self.red_flags,
        }

    def get_node(self, node_id: str) -> Optional[Node]:
        for n in self.nodes:
            if n.id == node_id:
                return n
        return None

    def get_nodes_by_type(self, node_type: str) -> list[Node]:
        return [n for n in self.nodes if n.type == node_type]

    def get_edges_from(self, source_id: str) -> list[Edge]:
        return [e for e in self.edges if e.source == source_id]

    def get_edges_to(self, target_id: str) -> list[Edge]:
        return [e for e in self.edges if e.target == target_id]

    def get_snomed_lookup(self) -> dict:
        """Return a lookup dict for SNOMED codes: term -> {code, display}"""
        lookup = {}
        for node in self.nodes:
            if node.snomed:
                # Add by name
                lookup[node.name.lower()] = {
                    "code": node.snomed,
                    "display": node.display,
                }
                # Add by display if different
                if node.display.lower() != node.name.lower():
                    lookup[node.display.lower()] = {
                        "code": node.snomed,
                        "display": node.display,
                    }
                # Add aliases
                for alias in node.properties.get("alias", []):
                    lookup[alias.lower()] = {
                        "code": node.snomed,
                        "display": node.display,
                    }
        return lookup

    def get_extraction_context(self) -> dict:
        """Generate context for LLM entity extraction."""
        symptoms = [n.name for n in self.get_nodes_by_type("symptom")]
        diagnoses = [n.name for n in self.get_nodes_by_type("diagnosis")]
        medications = [n.name for n in self.get_nodes_by_type("medication")]

        symptom_diagnosis_map = {}
        for edge in self.edges:
            if edge.relation == "suggests":
                src = self.get_node(edge.source)
                tgt = self.get_node(edge.target)
                if src and tgt:
                    if src.name not in symptom_diagnosis_map:
                        symptom_diagnosis_map[src.name] = []
                    symptom_diagnosis_map[src.name].append(tgt.name)

        diagnosis_treatment_map = {}
        for edge in self.edges:
            if edge.relation == "treated_by":
                src = self.get_node(edge.source)
                tgt = self.get_node(edge.target)
                if src and tgt:
                    if src.name not in diagnosis_treatment_map:
                        diagnosis_treatment_map[src.name] = []
                    diagnosis_treatment_map[src.name].append(tgt.name)

        return {
            "known_symptoms": symptoms,
            "known_diagnoses": diagnoses,
            "known_medications": medications,
            "symptom_diagnosis_associations": symptom_diagnosis_map,
            "diagnosis_treatment_associations": diagnosis_treatment_map,
            "red_flags": self.red_flags,
        }


def slugify(name: str) -> str:
    """Convert name to a slug ID."""
    return re.sub(r'[^a-z0-9]+', '_', name.lower()).strip('_')


def parse_list(value: str) -> list:
    """Parse a bracketed list like [A, B, C]."""
    if not value or not value.strip().startswith('['):
        return []
    inner = value.strip()[1:-1]
    return [item.strip() for item in inner.split(',') if item.strip()]


def parse_yaml_like_block(lines: list[str]) -> dict:
    """Parse indented key-value pairs under a header."""
    result = {}
    current_key = None
    current_value = []

    for line in lines:
        if not line.strip() or line.strip().startswith('#'):
            continue

        # Check if it's a key-value line
        if line.startswith('- ') and ':' in line:
            # Save previous key
            if current_key:
                val = '\n'.join(current_value).strip()
                if val.startswith('[') and val.endswith(']'):
                    result[current_key] = parse_list(val)
                else:
                    result[current_key] = val
                current_value = []

            # Parse new key
            content = line[2:].strip()
            key, _, value = content.partition(':')
            current_key = key.strip()
            value = value.strip()

            if value.startswith('[') and value.endswith(']'):
                result[current_key] = parse_list(value)
                current_key = None
            elif value:
                result[current_key] = value
                current_key = None
            # else: multi-line value coming

        elif line.startswith('    ') and current_key:
            # Continuation of multi-line value
            current_value.append(line.strip())

    # Save last key
    if current_key and current_value:
        val = '\n'.join(current_value).strip()
        result[current_key] = val

    return result


def parse_protocol(markdown_path: str) -> ProtocolOntology:
    """Parse a protocol markdown file into an ontology."""
    path = Path(markdown_path)
    content = path.read_text()

    # Extract metadata from blockquote at top
    version = "1.0"
    domain = "general"
    meta_match = re.search(r'^>\s*version:\s*(.+)$', content, re.MULTILINE)
    if meta_match:
        version = meta_match.group(1).strip()
    domain_match = re.search(r'^>\s*domain:\s*(.+)$', content, re.MULTILINE)
    if domain_match:
        domain = domain_match.group(1).strip()

    nodes: list[Node] = []
    edges: list[Edge] = []
    decision_trees: list[DecisionTree] = []
    vital_signs = {}
    red_flags = []

    # Split by main sections (## headers)
    sections = re.split(r'\n##\s+', content)

    for section in sections[1:]:  # Skip preamble
        lines = section.split('\n')
        section_title = lines[0].strip()

        if section_title == "Symptoms":
            nodes.extend(parse_entity_section(lines[1:], "symptom", edges))

        elif section_title == "Diagnoses":
            nodes.extend(parse_entity_section(lines[1:], "diagnosis", edges))

        elif section_title == "Medications":
            nodes.extend(parse_entity_section(lines[1:], "medication", edges))

        elif section_title == "Decision Trees":
            decision_trees.extend(parse_decision_trees(lines[1:]))

        elif "Vital Signs" in section_title:
            vital_signs = parse_vital_signs(lines[1:])

        elif "Red Flags" in section_title:
            red_flags = parse_red_flags(lines[1:])

    return ProtocolOntology(
        version=version,
        domain=domain,
        nodes=nodes,
        edges=edges,
        decision_trees=decision_trees,
        vital_signs=vital_signs,
        red_flags=red_flags,
    )


def parse_entity_section(lines: list[str], entity_type: str, edges: list[Edge]) -> list[Node]:
    """Parse a section of entities (symptoms, diagnoses, medications)."""
    nodes = []
    current_name = None
    current_lines = []

    for line in lines:
        if line.startswith('### '):
            # Process previous entity
            if current_name and current_lines:
                node = parse_entity(current_name, current_lines, entity_type, edges)
                if node:
                    nodes.append(node)
            current_name = line[4:].strip()
            current_lines = []
        elif current_name:
            current_lines.append(line)

    # Process last entity
    if current_name and current_lines:
        node = parse_entity(current_name, current_lines, entity_type, edges)
        if node:
            nodes.append(node)

    return nodes


def parse_entity(name: str, lines: list[str], entity_type: str, edges: list[Edge]) -> Optional[Node]:
    """Parse a single entity into a Node and create edges."""
    props = parse_yaml_like_block(lines)
    if not props:
        return None

    node_id = slugify(name)
    display = props.pop('display', name)
    snomed = props.pop('snomed', None)
    icd10 = props.pop('icd10', None)
    rxnorm = props.pop('rxnorm', None)

    # Create edges based on relationships
    if 'suggests' in props:
        targets = props.pop('suggests')
        for target in targets:
            edges.append(Edge(
                source=node_id,
                target=slugify(target),
                relation="suggests",
            ))

    if 'treated_by' in props:
        targets = props.pop('treated_by')
        for target in targets:
            edges.append(Edge(
                source=node_id,
                target=slugify(target),
                relation="treated_by",
            ))

    if 'treats' in props:
        targets = props.pop('treats')
        for target in targets:
            edges.append(Edge(
                source=slugify(target),
                target=node_id,
                relation="treated_by",
            ))

    if 'contraindicated_if' in props:
        targets = props.pop('contraindicated_if')
        for target in targets:
            edges.append(Edge(
                source=node_id,
                target=slugify(target),
                relation="contraindicated_if",
            ))

    if 'workup' in props:
        targets = props.pop('workup')
        for target in targets:
            edges.append(Edge(
                source=node_id,
                target=slugify(target),
                relation="requires_workup",
            ))

    if 'typical_symptoms' in props:
        targets = props.pop('typical_symptoms')
        for target in targets:
            edges.append(Edge(
                source=slugify(target),
                target=node_id,
                relation="suggests",
            ))

    return Node(
        id=node_id,
        type=entity_type,
        name=name,
        display=display,
        snomed=snomed,
        icd10=icd10,
        rxnorm=rxnorm,
        properties=props,
    )


def parse_decision_trees(lines: list[str]) -> list[DecisionTree]:
    """Parse decision tree code blocks."""
    trees = []
    content = '\n'.join(lines)

    # Find all ### headers followed by code blocks
    pattern = r'###\s+(.+?)\n```\n(.*?)```'
    matches = re.findall(pattern, content, re.DOTALL)

    for name, tree_content in matches:
        trees.append(DecisionTree(
            id=slugify(name),
            name=name.strip(),
            content=tree_content.strip(),
        ))

    return trees


def parse_vital_signs(lines: list[str]) -> dict:
    """Parse vital signs reference tables."""
    vital_signs = {"ranges": [], "definitions": {}}
    content = '\n'.join(lines)

    # Parse table if present
    table_match = re.search(r'\|.+\|.+\|', content)
    if table_match:
        table_lines = [l for l in lines if l.strip().startswith('|') and '---' not in l]
        if len(table_lines) > 1:
            headers = [h.strip() for h in table_lines[0].split('|')[1:-1]]
            for row in table_lines[1:]:
                cells = [c.strip() for c in row.split('|')[1:-1]]
                if cells:
                    vital_signs["ranges"].append(dict(zip(headers, cells)))

    # Parse definitions
    def_section = re.search(r'###\s+\w+\s+Definitions?\n(.*?)(?=\n###|\n---|\Z)', content, re.DOTALL)
    if def_section:
        for line in def_section.group(1).split('\n'):
            if line.startswith('- '):
                parts = line[2:].split(':')
                if len(parts) == 2:
                    vital_signs["definitions"][parts[0].strip()] = parts[1].strip()

    return vital_signs


def parse_red_flags(lines: list[str]) -> list[str]:
    """Parse red flags section."""
    flags = []
    for line in lines:
        if line.startswith('- '):
            flags.append(line[2:].strip())
    return flags


def generate_prompt_context(ontology: ProtocolOntology) -> str:
    """Generate the dynamic extraction context for LLM prompts."""
    ctx = ontology.get_extraction_context()

    prompt = f"""## Clinical Protocol Context ({ontology.domain.title()})

### Known Symptoms to Extract
{', '.join(ctx['known_symptoms'])}

### Known Diagnoses to Recognize
{', '.join(ctx['known_diagnoses'])}

### Known Medications to Extract
{', '.join(ctx['known_medications'])}

### Symptom-Diagnosis Associations
When you see these symptoms, consider these diagnoses:
"""
    for symptom, diagnoses in ctx['symptom_diagnosis_associations'].items():
        prompt += f"- {symptom} → {', '.join(diagnoses)}\n"

    prompt += """
### Diagnosis-Treatment Associations
Standard treatments by diagnosis:
"""
    for diagnosis, treatments in ctx['diagnosis_treatment_associations'].items():
        prompt += f"- {diagnosis} → {', '.join(treatments)}\n"

    prompt += f"""
### Red Flags (Always Document if Present)
{chr(10).join('- ' + rf for rf in ctx['red_flags'][:10])}

Use this protocol context to guide entity extraction. Prioritize terms from this protocol when they match the clinical content.
"""
    return prompt


# Singleton to cache parsed protocol
_cached_ontology: Optional[ProtocolOntology] = None
_cached_path: Optional[str] = None


def get_ontology(protocol_path: str, force_reload: bool = False) -> ProtocolOntology:
    """Get the parsed ontology, using cache if available."""
    global _cached_ontology, _cached_path

    if not force_reload and _cached_ontology and _cached_path == protocol_path:
        return _cached_ontology

    _cached_ontology = parse_protocol(protocol_path)
    _cached_path = protocol_path
    return _cached_ontology


def clear_cache():
    """Clear the cached ontology."""
    global _cached_ontology, _cached_path
    _cached_ontology = None
    _cached_path = None


if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        print("Usage: python protocol_parser.py <protocol.md> [--json|--prompt]")
        sys.exit(1)

    protocol_path = sys.argv[1]
    output_mode = sys.argv[2] if len(sys.argv) > 2 else "--json"

    ontology = parse_protocol(protocol_path)

    if output_mode == "--prompt":
        print(generate_prompt_context(ontology))
    else:
        print(json.dumps(ontology.to_dict(), indent=2))
