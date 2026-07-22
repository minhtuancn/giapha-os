import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export interface PersonNode {
  id: string;
  name: string;
  role?: string;
  birthYear?: string;
  children?: PersonNode[];
}

export const mockFamilyData: PersonNode = {
  id: '1',
  name: 'Nguyễn Văn A',
  role: 'Ông Nội',
  birthYear: '1940',
  children: [
    {
      id: '2',
      name: 'Nguyễn Văn B',
      role: 'Cha',
      birthYear: '1970',
      children: [
        {
          id: '4',
          name: 'Nguyễn Văn C',
          role: 'Con Trai',
          birthYear: '1995',
        },
        {
          id: '5',
          name: 'Nguyễn Thị D',
          role: 'Con Gái',
          birthYear: '1998',
        },
      ],
    },
    {
      id: '3',
      name: 'Nguyễn Thị E',
      role: 'Cô',
      birthYear: '1975',
      children: [
        {
          id: '6',
          name: 'Trần Văn F',
          role: 'Cháu Trai',
          birthYear: '2000',
        },
      ],
    },
  ],
};

interface TreeNodeProps {
  node: PersonNode;
  level: number;
  isLastNode?: boolean;
}

const TreeNode: React.FC<TreeNodeProps> = ({ node, level, isLastNode = false }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasChildren = node.children && node.children.length > 0;

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsExpanded(!isExpanded);
  };

  return (
    <View style={styles.nodeContainer}>
      {/* Visual Connecting Lines */}
      {level > 0 && (
        <View style={[styles.verticalLine, { left: 24 }]} />
      )}
      {level > 0 && isLastNode && (
         <View style={[styles.verticalLineCover, { left: 24 }]} />
      )}

      <View style={[styles.nodeContent, { marginLeft: level * 30 }]}>
        {level > 0 && <View style={styles.horizontalLine} />}
        
        <TouchableOpacity
          style={styles.card}
          onPress={toggleExpand}
          activeOpacity={0.8}
        >
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarText}>{node.name.charAt(0)}</Text>
          </View>
          
          <View style={styles.infoContainer}>
            <Text style={styles.nameText}>{node.name}</Text>
            {node.role && (
              <Text style={styles.roleText}>
                {node.role} {node.birthYear ? `• ${node.birthYear}` : ''}
              </Text>
            )}
          </View>

          {hasChildren && (
            <View style={styles.expandIconContainer}>
              <Text style={styles.expandIconText}>
                {isExpanded ? '−' : '+'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {isExpanded && hasChildren && (
        <View style={styles.childrenContainer}>
          {node.children!.map((child, index) => (
            <TreeNode
              key={child.id}
              node={child}
              level={level + 1}
              isLastNode={index === node.children!.length - 1}
            />
          ))}
        </View>
      )}
    </View>
  );
};

export default function TreeView() {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.headerTitle}>Cây Gia Phả</Text>
      <View style={styles.treeWrapper}>
        <TreeNode node={mockFamilyData} level={0} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 20,
    marginTop: 10,
    textAlign: 'center',
  },
  treeWrapper: {
    paddingRight: 10,
  },
  nodeContainer: {
    position: 'relative',
  },
  nodeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
  },
  verticalLine: {
    position: 'absolute',
    top: -6,
    bottom: -6,
    width: 2,
    backgroundColor: '#D1D5DB',
  },
  verticalLineCover: {
    position: 'absolute',
    top: 35, // Half of card height roughly to cover the line going down
    bottom: -6,
    width: 2,
    backgroundColor: '#F3F4F6', // Match background to hide line below last node
    zIndex: 1,
  },
  horizontalLine: {
    width: 20,
    height: 2,
    backgroundColor: '#D1D5DB',
    marginRight: 8,
  },
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    zIndex: 2,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  infoContainer: {
    flex: 1,
  },
  nameText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  roleText: {
    fontSize: 13,
    color: '#6B7280',
  },
  expandIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  expandIconText: {
    fontSize: 18,
    color: '#3B82F6',
    fontWeight: '600',
    marginTop: -2, // Center the +- vertically better
  },
  childrenContainer: {
    // Layout is handled by recursive TreeNodes
  },
});
