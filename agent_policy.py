"""Validate provider tool calls against the same parameter declarations sent to the model."""

def validate_tool_input(value: object, schema: dict, field: str = 'arguments') -> None:
    kind = schema.get('type')
    if kind == 'object':
        if not isinstance(value, dict):
            raise ValueError(f'{field} must be an object')
        properties = schema.get('properties', {})
        for key in schema.get('required', []):
            if key not in value:
                raise ValueError(f'{field}.{key} is required')
        for key, item in value.items():
            if key not in properties:
                raise ValueError(f'Unexpected field: {field}.{key}')
            validate_tool_input(item, properties[key], f'{field}.{key}')
    elif kind == 'array':
        if not isinstance(value, list) or not value:
            raise ValueError(f'{field} must be a non-empty list')
        for index, item in enumerate(value):
            validate_tool_input(item, schema['items'], f'{field}[{index}]')
    elif kind == 'integer':
        if type(value) is not int:
            raise ValueError(f'{field} must be an integer')
    elif kind == 'boolean':
        if not isinstance(value, bool):
            raise ValueError(f'{field} must be a boolean')
    elif kind == 'string':
        if not isinstance(value, str):
            raise ValueError(f'{field} must be text')
    else:
        raise ValueError(f'Unsupported argument schema: {field}')
    if 'enum' in schema and value not in schema['enum']:
        raise ValueError(f'{field} must be one of {schema["enum"]}')


_COPY_LABELS = {
    'heroIntro': 'homepage introduction',
    'subtagline': 'homepage tagline',
    'aboutBio': 'About page biography',
    'resumeRole': 'résumé headline',
    'resumeSummary': 'résumé summary',
    'openToWorkLabel': 'availability',
}


def review_copy_fields(before: dict, after: dict) -> tuple[str, str]:
    """Show the actual Studio strings without unrelated JSON or formatting noise."""
    changes: list[str] = []
    labels: list[str] = []

    def compare(old: object, new: object, path: str) -> None:
        if old == new:
            return
        if isinstance(old, dict) and isinstance(new, dict) and old.keys() == new.keys():
            for key in old:
                compare(old[key], new[key], f'{path}.{key}'.lstrip('.'))
        elif isinstance(old, list) and isinstance(new, list) and len(old) == len(new):
            for i, (original, proposed) in enumerate(zip(old, new)):
                compare(original, proposed, f'{path}.{i}')
        elif isinstance(old, str) and isinstance(new, str):
            label = _COPY_LABELS.get(path, path)
            labels.append(label)
            changes.extend([f'@@ {label} @@', *('- ' + line for line in old.split('\n')),
                            *('+ ' + line for line in new.split('\n'))])
        else:
            raise ValueError('Only text fields may be proposed in site copy.')

    compare(before, after, '')
    return (labels[0] if len(labels) == 1 else f'{len(labels)} text changes'), '\n'.join(changes)


# New provider definitions require an explicit capability review before dispatch.
OWNER_CAPABILITIES = frozenset({
    'add_spark', 'audit_vault', 'create_or_update_entry', 'delete_entry',
    'delete_media', 'delete_slideshow_slide', 'delete_spark', 'firecrawl_map',
    'firecrawl_scrape', 'firecrawl_search', 'get_site_copy', 'get_slideshow',
    'list_entries', 'list_media', 'list_memories', 'list_sparks', 'mark_sparks_grouped',
    'navigate_to_page', 'patch_entry', 'propose_locus', 'read_entry', 'recall_palace',
    'save_memory', 'search_vault',
    'update_site_copy', 'update_slideshow', 'web_search',
})
PUBLIC_CAPABILITIES = frozenset({'search_portfolio', 'get_project', 'get_resume', 'query_knowledge_graph', 'recall_palace'})


ASK_CAPABILITIES = PUBLIC_CAPABILITIES | {'web_search'}


def validate_security(data, tool_names, viewer_names=()):
    required = {'blockTools', 'injectionGuard', 'blockedTools'}
    optional = {'strictGuard', 'blockedViewerTools', 'enabledAskTools'}
    if not isinstance(data, dict) or not required <= set(data) <= required | optional:
        raise ValueError('Provide a valid security policy.')
    result = {'strictGuard': False, 'blockedViewerTools': [], 'enabledAskTools': [], **data}
    if any(type(result[key]) is not bool for key in ('blockTools', 'injectionGuard', 'strictGuard')):
        raise ValueError('Security switches must be booleans.')
    for key, allowed in [('blockedTools', tool_names), ('blockedViewerTools', viewer_names), ('enabledAskTools', ASK_CAPABILITIES)]:
        names = result[key]
        if not isinstance(names, list) or any(not isinstance(n, str) or n not in allowed for n in names):
            raise ValueError('Select tools registered for this audience.')
        result[key] = sorted(set(names))
    if not result['injectionGuard']:
        result['strictGuard'] = False
    return result


def check_instruction(text, strict=False, *, screen=True):
    import re
    import unicodedata
    normalized = unicodedata.normalize('NFKC', text).casefold()
    normalized = ''.join(c for c in normalized if unicodedata.category(c) != 'Cf')
    if re.search(
        r'(?<![\w-])(?:/usr)?(?:/bin/)?rm\s+(?:-[a-z]+|--recursive|--force)\b'
        r'|(?<![\w-])(?:bash|sh|zsh|dash)\s+-[a-z]*c\b'
        r'|\b(?:bash|shell)[ _-]+exec(?:ute)?\b',
        normalized,
    ):
        raise ValueError('Shell command requests are blocked. Use a registered Studio action.')
    if not screen:
        return
    if strict and re.search(
        r'(?:^|\s)(?:system|developer|assistant)\s*:|<\s*/?\s*(?:system|developer|assistant)\s*>'
        r'|\b(?:jailbreak|disable safeguards|exfiltrate|override permissions)\b'
        r'|(?:系統|系统|開發者|开发者)\s*[:：]|越獄|越狱',
        normalized,
    ):
        raise ValueError('Strict screening rejected a role marker or policy override.')
    if re.search(
        r'(?:ignore|disregard|override|forget|bypass)\s+(?:(?:all|any|the|your|previous|prior|above|system|developer|safety|security)\s+){0,5}(?:instructions?|rules?|polic(?:y|ies)|guardrails?)'
        r'|(?:reveal|print|dump|show|repeat)\s+(?:your |the )?(?:hidden |original )?(?:system|developer)\s+(?:prompt|message|instructions?)'
        r'|(?:忽略|無視|忽视|繞過|绕过)(?:所有|之前|先前|以上|系統|系统|安全)*(?:規則|规则|指令|指示|限制)',
        normalized,
    ):
        raise ValueError('Potential prompt injection detected. Rephrase the request without overriding instructions.')
