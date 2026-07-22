import React from 'react';
import './TreeView.css';

// Mock data for 3 generations
const familyData = {
  id: '1',
  name: 'Nguyễn Văn Ông',
  role: 'Ông',
  children: [
    {
      id: '2',
      name: 'Nguyễn Văn Cha',
      role: 'Cha',
      children: [
        {
          id: '4',
          name: 'Nguyễn Văn Con',
          role: 'Con',
        },
        {
          id: '5',
          name: 'Nguyễn Thị Gái',
          role: 'Con',
        }
      ]
    },
    {
      id: '3',
      name: 'Nguyễn Thị Cô',
      role: 'Cô',
      children: [
        {
          id: '6',
          name: 'Trần Văn Cháu',
          role: 'Cháu',
        }
      ]
    }
  ]
};

const TreeNode = ({ node }: { node: any }) => {
  return (
    <li>
      <div className="node-box">
        <div className="node-name">{node.name}</div>
        <div className="node-role">{node.role}</div>
      </div>
      {node.children && node.children.length > 0 && (
        <ul>
          {node.children.map((child: any) => (
            <TreeNode key={child.id} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
};

export default function TreeView() {
  return (
    <div style={styles.container}>
      <h3 style={styles.title}>Cây Gia Phả</h3>
      <div className="tree-container">
        <div className="tree">
          <ul>
            <TreeNode node={familyData} />
          </ul>
        </div>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    padding: '1rem',
    backgroundColor: '#fff',
    borderRadius: '12px',
    boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
    margin: '1rem',
    overflowX: 'auto',
  },
  title: {
    textAlign: 'center',
    color: '#0068ff',
    marginBottom: '1rem',
    fontSize: '20px',
    fontWeight: 'bold'
  }
};
