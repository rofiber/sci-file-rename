#!/usr/bin/env python3
"""
File Renamer Backend
Handles file operations for batch renaming files based on CSV input.
"""

import os
import sys
import json
import csv
from pathlib import Path
from typing import List, Dict, Tuple, Optional
from collections import Counter


def get_files_by_extension(folder_path: str, extension: str) -> List[Dict]:
    """
    Get all files with the specified extension from the folder,
    sorted by modification time.
    
    Args:
        folder_path: Path to the folder
        extension: File extension to filter (e.g., '.txt', '.pdf')
    
    Returns:
        List of file info dictionaries sorted by modification time
    """
    folder = Path(folder_path)
    if not folder.exists() or not folder.is_dir():
        return []
    
    if not extension.startswith('.'):
        extension = '.' + extension
    
    files = []
    for file_path in folder.iterdir():
        if file_path.is_file() and file_path.suffix.lower() == extension.lower():
            stat = file_path.stat()
            files.append({
                'name': file_path.name,
                'path': str(file_path),
                'mtime': stat.st_mtime,
                'size': stat.st_size
            })
    
    files.sort(key=lambda x: x['mtime'])
    return files


def get_file_extensions(folder_path: str) -> List[str]:
    """
    Get all unique file extensions in the folder.
    
    Args:
        folder_path: Path to the folder
    
    Returns:
        List of unique extensions found
    """
    folder = Path(folder_path)
    if not folder.exists() or not folder.is_dir():
        return []
    
    extensions = set()
    for file_path in folder.iterdir():
        if file_path.is_file() and file_path.suffix:
            extensions.add(file_path.suffix.lower())
    
    return sorted(list(extensions))


def parse_csv_names(csv_path: str) -> Tuple[List[str], Optional[str]]:
    """
    Parse CSV file to get new file names.
    Expects a single column CSV with file names (without extension).
    
    Args:
        csv_path: Path to the CSV file
    
    Returns:
        Tuple of (list of names, error message if any)
    """
    try:
        names = []
        with open(csv_path, 'r', encoding='utf-8-sig') as f:
            reader = csv.reader(f)
            for row in reader:
                if row and row[0].strip():
                    names.append(row[0].strip())
        return names, None
    except FileNotFoundError:
        return [], f"CSV file not found: {csv_path}"
    except Exception as e:
        return [], f"Error reading CSV: {str(e)}"


def find_duplicate_names(names: List[str]) -> Dict[str, int]:
    """
    Find duplicate names in the list.
    
    Args:
        names: List of file names
    
    Returns:
        Dictionary of duplicate names and their counts
    """
    counter = Counter(names)
    return {name: count for name, count in counter.items() if count > 1}


def validate_rename_operation(
    files: List[Dict],
    new_names: List[str]
) -> Dict:
    """
    Validate the rename operation.
    
    Args:
        files: List of file info dictionaries
        new_names: List of new names from CSV
    
    Returns:
        Validation result dictionary
    """
    result = {
        'valid': True,
        'file_count': len(files),
        'name_count': len(new_names),
        'count_match': len(files) == len(new_names),
        'duplicates': {},
        'error': None
    }
    
    if not result['count_match']:
        result['valid'] = False
        result['error'] = f"File count ({len(files)}) does not match CSV name count ({len(new_names)})"
        return result
    
    duplicates = find_duplicate_names(new_names)
    if duplicates:
        result['duplicates'] = duplicates
        result['duplicate_count'] = sum(count - 1 for count in duplicates.values())
    
    return result


def rename_files(
    files: List[Dict],
    new_names: List[str],
    new_extension: str
) -> Dict:
    """
    Rename files according to the new names.
    
    Args:
        files: List of file info dictionaries (sorted by mtime)
        new_names: List of new names from CSV
        new_extension: New file extension to use
    
    Returns:
        Result dictionary with success status and details
    """
    if not new_extension.startswith('.'):
        new_extension = '.' + new_extension
    
    results = {
        'success': True,
        'renamed': [],
        'errors': []
    }
    
    for i, (file_info, new_name) in enumerate(zip(files, new_names)):
        old_path = Path(file_info['path'])
        new_filename = new_name + new_extension
        new_path = old_path.parent / new_filename
        
        try:
            if new_path.exists() and new_path != old_path:
                temp_path = old_path.parent / f"__temp_rename_{i}_{new_filename}"
                old_path.rename(temp_path)
                results['renamed'].append({
                    'old': file_info['name'],
                    'new': new_filename,
                    'temp': str(temp_path)
                })
            else:
                old_path.rename(new_path)
                results['renamed'].append({
                    'old': file_info['name'],
                    'new': new_filename
                })
        except Exception as e:
            results['success'] = False
            results['errors'].append({
                'file': file_info['name'],
                'error': str(e)
            })
    
    for item in results['renamed']:
        if 'temp' in item:
            try:
                temp_path = Path(item['temp'])
                final_path = temp_path.parent / item['new']
                temp_path.rename(final_path)
                del item['temp']
            except Exception as e:
                results['success'] = False
                results['errors'].append({
                    'file': item['new'],
                    'error': f"Failed to finalize rename: {str(e)}"
                })
    
    return results


def handle_command(command: str, params: Dict) -> Dict:
    """
    Handle commands from the Electron frontend.
    
    Args:
        command: Command name
        params: Command parameters
    
    Returns:
        Response dictionary
    """
    try:
        if command == 'get_extensions':
            extensions = get_file_extensions(params['folder_path'])
            return {'success': True, 'extensions': extensions}
        
        elif command == 'get_files':
            files = get_files_by_extension(
                params['folder_path'],
                params['extension']
            )
            return {'success': True, 'files': files}
        
        elif command == 'parse_csv':
            names, error = parse_csv_names(params['csv_path'])
            if error:
                return {'success': False, 'error': error}
            return {'success': True, 'names': names}
        
        elif command == 'validate':
            files = get_files_by_extension(
                params['folder_path'],
                params['extension']
            )
            names, error = parse_csv_names(params['csv_path'])
            if error:
                return {'success': False, 'error': error}
            
            validation = validate_rename_operation(files, names)
            return {'success': True, 'validation': validation}
        
        elif command == 'rename':
            files = get_files_by_extension(
                params['folder_path'],
                params['extension']
            )
            names, error = parse_csv_names(params['csv_path'])
            if error:
                return {'success': False, 'error': error}
            
            result = rename_files(files, names, params['new_extension'])
            return {'success': result['success'], 'result': result}
        
        else:
            return {'success': False, 'error': f'Unknown command: {command}'}
    
    except Exception as e:
        return {'success': False, 'error': str(e)}


def main():
    """Main entry point for command-line interface."""
    for line in sys.stdin:
        try:
            request = json.loads(line.strip())
            command = request.get('command', '')
            params = request.get('params', {})
            response = handle_command(command, params)
            print(json.dumps(response), flush=True)
        except json.JSONDecodeError as e:
            print(json.dumps({'success': False, 'error': f'Invalid JSON: {str(e)}'}), flush=True)
        except Exception as e:
            print(json.dumps({'success': False, 'error': str(e)}), flush=True)


if __name__ == '__main__':
    main()
